import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  findLatestReleaseRef,
  formatPackageReleaseNotes,
  inferBumpFromCommits,
  prependChangelogFile,
  readCommitsForPaths,
  type CommitEntry,
} from "./release-notes.mts";

export type BumpKind = "patch" | "minor" | "major" | "none";
export type BumpOption = BumpKind | "auto";

export interface PackageTarget {
  key: "sdk" | "contract" | "core";
  dir: string;
  name: string;
}

interface PlannedRelease {
  pkg: PackageTarget;
  manifestPath: string;
  raw: string;
  manifest: { version: string };
  remote: string | null;
  commits: CommitEntry[];
  nextVersion: string;
  notes: string;
}

const rootDir = path.resolve(import.meta.dirname, "..");

export const PUBLISH_ORDER: readonly PackageTarget[] = [
  { key: "sdk", dir: "packages/plugin-sdk", name: "@skyhro/workbench-plugin-sdk" },
  { key: "contract", dir: "packages/plugin-contract", name: "@skyhro/workbench-plugin-contract" },
  { key: "core", dir: "packages/core", name: "@skyhro/workbench-core" },
];

export function parseSemverTuple(version: string): [number, number, number] {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(version.trim());
  if (!m) throw new Error(`无效语义化版本号: ${version}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function compareSemver(a: string, b: string): number {
  const pa = parseSemverTuple(a);
  const pb = parseSemverTuple(b);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

export function bumpSemver(version: string, kind: BumpKind): string {
  const [major, minor, patch] = parseSemverTuple(version);
  if (kind === "none") return `${major}.${minor}.${patch}`;
  if (kind === "major") return `${major + 1}.0.0`;
  if (kind === "minor") return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

export function computeNextVersion(localVersion: string, remoteVersion: string | null, bump: BumpKind): string {
  if (remoteVersion === null || compareSemver(localVersion, remoteVersion) > 0) return localVersion;
  return bumpSemver(remoteVersion, bump === "none" ? "patch" : bump);
}

export function selectTargets(spec: string): PackageTarget[] {
  if (spec === "all" || spec === "changed") return [...PUBLISH_ORDER];
  const requested = new Set(spec.split(",").map((s) => s.trim()).filter(Boolean));
  if (requested.has("core")) requested.add("contract");
  const picked = PUBLISH_ORDER.filter((p) => requested.has(p.key));
  if (!picked.length) throw new Error(`未知发布目标: ${spec}（可选 changed, all, sdk, contract, core）`);
  return picked;
}

function queryPublishedVersion(pkgName: string, registry?: string): string | null {
  const args = ["view", pkgName, "version", ...(registry ? ["--registry", registry] : [])];
  const res = spawnSync("npm", args, { encoding: "utf8" });
  if (res.status !== 0) return null;
  const ver = res.stdout.trim();
  return /^\d+\.\d+\.\d+/.test(ver) ? ver : null;
}

function runPnpm(args: string[], cwd = rootDir) {
  const npmExec = process.env.npm_execpath;
  if (npmExec && /\.[cm]?js$/i.test(npmExec)) {
    execFileSync(process.execPath, [npmExec, ...args], { cwd, stdio: "inherit" });
  } else {
    execFileSync("pnpm", args, { cwd, stdio: "inherit", shell: process.platform === "win32" });
  }
}

function parseArgs(argv: string[]) {
  const get = (flag: string) => {
    const idx = argv.indexOf(flag);
    return idx >= 0 ? argv[idx + 1] : undefined;
  };
  const bump = (get("--bump") ?? "patch") as BumpOption;
  if (!["auto", "patch", "minor", "major", "none"].includes(bump)) {
    throw new Error(`不支持的 --bump 值: ${bump}`);
  }
  return {
    bump,
    packages: get("--packages") ?? "all",
    tag: get("--tag") ?? "latest",
    registry: get("--registry"),
    manifestOut: get("--manifest-out"),
    fromRegistry: argv.includes("--from-registry"),
    changelog: argv.includes("--changelog"),
    dryRun: argv.includes("--dry-run"),
    skipChecks: argv.includes("--skip-checks"),
  };
}

function buildPlan(opts: ReturnType<typeof parseArgs>): PlannedRelease[] {
  const candidates = selectTargets(opts.packages);
  const onlyChanged = opts.packages === "changed";
  const selectedKeys = new Set<PackageTarget["key"]>();
  const analyzed = candidates.map((pkg) => {
    const manifestPath = path.join(rootDir, pkg.dir, "package.json");
    const raw = readFileSync(manifestPath, "utf8");
    const manifest = JSON.parse(raw) as { version: string };
    const remote = opts.fromRegistry ? queryPublishedVersion(pkg.name, opts.registry) : null;
    const sinceRef = findLatestReleaseRef(rootDir, pkg.name);
    const commits = readCommitsForPaths(rootDir, [pkg.dir], sinceRef);
    const hasPendingLocalBump = remote !== null && compareSemver(manifest.version, remote) > 0;
    const changed = commits.length > 0 || (opts.fromRegistry && remote === null) || hasPendingLocalBump;
    if (!onlyChanged || changed) selectedKeys.add(pkg.key);
    return { pkg, manifestPath, raw, manifest, remote, commits };
  });

  if (onlyChanged && selectedKeys.has("contract")) selectedKeys.add("core");

  return analyzed
    .filter((item) => selectedKeys.has(item.pkg.key))
    .map((item) => {
      const resolvedBump: BumpKind = opts.bump === "auto" ? inferBumpFromCommits(item.commits) : opts.bump;
      const nextVersion = opts.fromRegistry
        ? computeNextVersion(item.manifest.version, item.remote, resolvedBump)
        : bumpSemver(item.manifest.version, resolvedBump);
      const notes = formatPackageReleaseNotes(item.pkg.name, nextVersion, item.commits);
      return { ...item, nextVersion, notes };
    });
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const planned = buildPlan(opts);
  if (!planned.length) {
    console.log("未检测到需要发布变更的包，跳过发版。");
    return;
  }
  if (!opts.skipChecks) runPnpm(["test"]);

  const tempPackDir = mkdtempSync(path.join(os.tmpdir(), "wb-npm-pack-"));
  try {
    for (const item of planned) {
      const updated = { ...item.manifest, version: item.nextVersion };
      writeFileSync(item.manifestPath, JSON.stringify(updated, null, 2) + "\n", "utf8");
      console.log(`${item.pkg.name}: ${item.manifest.version}${item.remote ? ` (npm:${item.remote})` : ""} -> ${item.nextVersion}`);
      const pkgCwd = path.join(rootDir, item.pkg.dir);
      const itemPackDir = path.join(tempPackDir, item.pkg.key);
      mkdirSync(itemPackDir, { recursive: true });
      runPnpm(["pack", "--pack-destination", itemPackDir], pkgCwd);
      if (!opts.dryRun) {
        const tgz = readdirSync(itemPackDir).find((f) => f.endsWith(".tgz"));
        if (!tgz) throw new Error(`未找到打包产物 tarball: ${item.pkg.name}`);
        const pubArgs = ["publish", path.join(itemPackDir, tgz), "--access", "public", "--tag", opts.tag];
        if (opts.registry) pubArgs.push("--registry", opts.registry);
        execFileSync("npm", pubArgs, { cwd: pkgCwd, stdio: "inherit", shell: process.platform === "win32" });
      }
    }

    if (opts.dryRun) {
      console.log("Dry-run 校验完成（tarball 已验证可打包含依赖替换），未改动仓库版本号。\n");
      for (const item of planned) console.log(item.notes + "\n");
      return;
    }

    if (opts.changelog) prependChangelogFile(path.join(rootDir, "CHANGELOG.md"), planned.map((p) => p.notes));
    if (opts.manifestOut) {
      const records = planned.map((p) => ({ tag: `${p.pkg.name}@${p.nextVersion}`, name: p.pkg.name, version: p.nextVersion, notes: p.notes }));
      writeFileSync(opts.manifestOut, JSON.stringify(records, null, 2) + "\n", "utf8");
    }
  } finally {
    if (opts.dryRun) {
      for (const item of planned) writeFileSync(item.manifestPath, item.raw, "utf8");
    }
    if (tempPackDir) rmSync(tempPackDir, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  main();
}
