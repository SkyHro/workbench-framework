import { execFile } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { issueRepo, issueText, type ErrorReport } from "./types";
import { tMain } from "../i18n";

const execute = promisify(execFile);
export const issueBase = "https://github.com/" + issueRepo + "/issues";

export function issueBaseFor(repo = issueRepo): string {
  return "https://github.com/" + repo + "/issues";
}

export function issueDraft(report: ErrorReport, repo = issueRepo) {
  return issueBaseFor(repo) + "/new?" + new URLSearchParams(issueText(report, tMain));
}

async function gh(args: string[]) {
  const { stdout } = await execute("gh", args, {
    timeout: 20000,
    maxBuffer: 256 * 1024,
    env: { ...process.env, GH_PROMPT_DISABLED: "1", GH_HOST: "github.com" },
  });
  return stdout.trim();
}

export async function createIssue(report: ErrorReport, run = gh, repoName = issueRepo) {
  const repo = "github.com/" + repoName;
  const base = issueBaseFor(repoName);
  const { title, body } = issueText(report, tMain);
  const previous = JSON.parse(
    await run(["issue", "list", "--repo", repo, "--state", "all", "--author", "@me",
      "--search", report.id + " in:body", "--json", "number,body"]),
  );
  const existing = previous.find((item: { number: number; body: string }) => item.body?.includes(report.id));
  if (existing && Number.isSafeInteger(existing.number) && existing.number > 0) return existing.number as number;
  const dir = await mkdtemp(path.join(tmpdir(), "workbench-issue-"));
  let url: string;
  try {
    const file = path.join(dir, "report.md");
    await writeFile(file, body, { mode: 0o600 });
    url = await run(["issue", "create", "--repo", repo, "--title", title, "--body-file", file]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  const number = Number(url.slice(base.length + 1));
  if (!Number.isSafeInteger(number) || number <= 0 || url !== base + "/" + number) {
    throw Error(tMain("main.support.issueNoReceipt"));
  }
  return number;
}
