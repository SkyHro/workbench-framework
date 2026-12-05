import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

export type ResolvedBump = "patch" | "minor" | "major";
export type CommitCategory = "breaking" | "feat" | "fix" | "other";

export interface CommitEntry {
  hash: string;
  subject: string;
  body: string;
}

const SECTION_TITLES: Record<CommitCategory, string> = {
  breaking: "破坏性变更",
  feat: "新功能",
  fix: "问题修复",
  other: "其他改动",
};

const SECTION_ORDER: readonly CommitCategory[] = ["breaking", "feat", "fix", "other"];
const BUMP_RANK: Record<ResolvedBump, number> = { patch: 1, minor: 2, major: 3 };

function runGit(cwd: string, args: string[]): string {
  try {
    return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

export function classifyCommit(commit: CommitEntry): CommitCategory {
  if (/^[a-z]+(?:\([^)]+\))?!:/i.test(commit.subject) || /^BREAKING[ -]CHANGE:/m.test(commit.body)) {
    return "breaking";
  }
  if (/^feat(?:\([^)]+\))?:/i.test(commit.subject)) return "feat";
  if (/^fix(?:\([^)]+\))?:/i.test(commit.subject)) return "fix";
  return "other";
}

export function inferBumpFromCommits(commits: readonly CommitEntry[]): ResolvedBump {
  let best: ResolvedBump = "patch";
  for (const commit of commits) {
    const category = classifyCommit(commit);
    const next: ResolvedBump = category === "breaking" ? "major" : category === "feat" ? "minor" : "patch";
    if (BUMP_RANK[next] > BUMP_RANK[best]) best = next;
  }
  return best;
}

export function findLatestReleaseRef(cwd: string, pkgName: string): string | null {
  const tags = runGit(cwd, ["tag", "-l", `${pkgName}@*`, "--sort=-v:refname"]);
  if (tags) return tags.split(/\r?\n/)[0] || null;
  const releaseCommit = runGit(cwd, ["log", "-n", "1", "--grep=^chore(release):", "--format=%H"]);
  return releaseCommit || null;
}

export function readCommitsForPaths(
  cwd: string,
  paths: readonly string[],
  sinceRef: string | null,
  limit = 30,
): CommitEntry[] {
  const range = sinceRef ? `${sinceRef}..HEAD` : "HEAD";
  const raw = runGit(cwd, [
    "log",
    range,
    "-n",
    String(limit),
    "--no-merges",
    "--format=%h%x1f%s%x1f%b%x1e",
    "--",
    ...paths,
  ]);
  if (!raw) return [];
  return raw
    .split("\x1e")
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const [hash = "", subject = "", body = ""] = chunk.split("\x1f");
      return { hash: hash.trim(), subject: subject.trim(), body: body.trim() };
    })
    .filter((entry) => entry.subject && !/^chore\(release\):/i.test(entry.subject));
}

export function formatPackageReleaseNotes(
  pkgName: string,
  version: string,
  commits: readonly CommitEntry[],
  dateStr = new Date().toISOString().slice(0, 10),
): string {
  const grouped: Record<CommitCategory, string[]> = { breaking: [], feat: [], fix: [], other: [] };
  for (const commit of commits) {
    const category = classifyCommit(commit);
    const cleanSubject = commit.subject.replace(/^[a-z]+(?:\([^)]+\))?!?:\s*/i, "") || commit.subject;
    grouped[category].push(`- ${cleanSubject} (\`${commit.hash}\`)`);
  }

  const lines: string[] = [`## ${pkgName}@${version} (${dateStr})`, ""];
  let hasItems = false;
  for (const category of SECTION_ORDER) {
    if (!grouped[category].length) continue;
    hasItems = true;
    lines.push(`### ${SECTION_TITLES[category]}`, "", ...grouped[category], "");
  }
  if (!hasItems) {
    lines.push("### 其他改动", "", "- 同步版本发布与上游依赖更新", "");
  }
  return lines.join("\n").trimEnd();
}

export function insertIntoChangelog(existing: string, sectionMarkdown: string): string {
  const heading = sectionMarkdown.split(/\r?\n/, 1)[0]?.trim();
  const base = existing.trim() ? existing : "# Changelog\n\n所有对外发布的 npm 包变更记录如下。\n";
  if (heading && base.includes(heading)) return base.trimEnd() + "\n";

  const match = /^# Changelog[^\n]*\n+(?:[^\n#][^\n]*\n+)?/i.exec(base);
  if (match) {
    const prefix = match[0].trimEnd();
    const rest = base.slice(match[0].length).trimStart();
    return rest ? `${prefix}\n\n${sectionMarkdown}\n\n${rest.trimEnd()}\n` : `${prefix}\n\n${sectionMarkdown}\n`;
  }
  return `# Changelog\n\n${sectionMarkdown}\n\n${base.trimEnd()}\n`;
}

export function prependChangelogFile(changelogPath: string, sections: readonly string[]): void {
  if (!sections.length) return;
  let content = existsSync(changelogPath) ? readFileSync(changelogPath, "utf8") : "";
  for (const section of [...sections].reverse()) {
    content = insertIntoChangelog(content, section);
  }
  writeFileSync(changelogPath, content, "utf8");
}
