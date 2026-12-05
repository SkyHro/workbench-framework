import { parsePackage } from "@skyhro/workbench-plugin-contract";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const releaseDir = path.resolve(import.meta.dirname, "../release");
const root = fileURLToPath(new URL("../../../", import.meta.url));
process.chdir(root);
const repo = process.env.WORKBENCH_MARKET_REPO;
if (!repo) throw new Error("请通过环境变量 WORKBENCH_MARKET_REPO 指定发行目标仓库（如 owner/market）");
const gh = (args: string[]) => execFileSync("gh", [...args, "--repo", repo], { encoding: "utf8" });
const { version } = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
const pluginPath = process.argv[2] && path.resolve(process.env.INIT_CWD || root, process.argv[2]);
if (process.argv.length !== 3 || !pluginPath) throw Error("用法：pnpm --filter @skyhro/workbench-desktop release:publish -- <插件版本包.json>");
assert.ok(process.platform === "darwin" && process.arch === "arm64", "当前发行目标为 macOS Apple Silicon");
const actor = execFileSync("gh", ["api", "user", "--jq", ".login"], { encoding: "utf8" }).trim();
const permission = execFileSync("gh", ["api", "repos/" + repo + "/collaborators/" + actor + "/permission", "--jq", ".permission"], { encoding: "utf8" });
assert.equal(permission.trim(), "admin", "发布需要市场仓库管理员权限");

const tag = "client-v" + version, name = path.basename(pluginPath);
const pnpm = (...args: string[]) => process.env.npm_execpath && /\.[cm]?js$/i.test(process.env.npm_execpath)
  ? execFileSync(process.execPath, [process.env.npm_execpath, ...args], { stdio: "inherit" })
  : execFileSync("pnpm", args, { stdio: "inherit" });
pnpm("run", "build");
const pkg = parsePackage(JSON.parse(await readFile(pluginPath, "utf8")));
assert.equal(name, pkg.id + "-" + pkg.version + ".json", "插件文件名与清单不一致");
const existingTags = execFileSync("gh", ["api", "--paginate", "repos/" + repo + "/releases", "--jq", ".[].tag_name"], { encoding: "utf8" }).trim().split("\n");
const existing: { isDraft: boolean; assets: { name: string; digest: string }[] } | null = existingTags.includes(tag) ? JSON.parse(gh(["release", "view", tag, "--json", "assets,isDraft"])) : null;
assert.ok(!existing || existing.isDraft, "此客户端版本已发布。发布单个新插件请使用管理员表单");
const zip = "workbench-" + version + "-macos-arm64.zip";
const assets = new Map(existing?.assets.map(asset => [asset.name, asset]));
if (!assets.has(zip) && !assets.has(zip + ".sha256")) pnpm("--filter", "@skyhro/workbench-desktop", "run", "package:mac");
if (!existing) gh(["release", "create", tag, "--draft", "--prerelease", "--target", "master", "--title", "Workbench " + version + " · macOS Apple Silicon", "--notes", "含客户端 ZIP 与 SHA-256 校验文件。"]);
for (const file of [path.join(releaseDir, zip), path.join(releaseDir, zip + ".sha256"), pluginPath]) {
  const filename = path.basename(file), asset = assets.get(filename);
  if (asset) {
    if (filename === name) {
      const hash = createHash("sha256");
      for await (const chunk of createReadStream(file)) hash.update(chunk);
      assert.equal(asset.digest, "sha256:" + hash.digest("hex"), "草稿中的同名插件字节不同");
    }
  } else gh(["release", "upload", tag, file]);
}
const output = gh(["workflow", "run", "market.yml", "--ref", "master", "-f", "operation=publish-both", "-f", "client_version=" + version, "-f", "plugin_file=" + name, "-f", "staging_tag=" + tag]);
console.log(output.trim());
const id = output.match(/\/actions\/runs\/(\d+)/)?.[1];
if (id) execFileSync("gh", ["run", "watch", id, "--repo", repo, "--exit-status"], { stdio: "inherit" });
