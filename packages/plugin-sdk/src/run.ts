#!/usr/bin/env node
import { Command } from "commander";
import { readFile } from "node:fs/promises";
import { bundleEntry } from "./bundle.js";
import { validateExtensionHeader, validatePlugin } from "./index.js";
import { runHostLocal, runSandbox } from "./runner.js";
import type { Context } from "./types.js";

const defaultContext: Context = {
  slot: "item.detail",
  contributionId: "summary",
  item: {
    id: "sample-item",
    name: "示例条目",
    description: "本地试跑示例上下文",
    category: "示例分类",
    tags: ["demo", "template"],
  },
  workspace: {
    items: [
      { id: "sample-item", name: "示例条目", description: "本地试跑示例上下文", category: "示例分类", tags: ["demo", "template"] },
    ],
  },
};

async function runCommand(manifestPath: string, entryOrContext?: string, opts?: { context?: string }) {
  const data = JSON.parse(await readFile(manifestPath, "utf8"));
  const ctx: Context = opts?.context
    ? JSON.parse(await readFile(opts.context, "utf8"))
    : { ...defaultContext, contributionId: data.contributions?.[0]?.id ?? "summary", slot: data.contributions?.[0]?.slot ?? "item.detail" };

  let pkg;
  if (entryOrContext) {
    const header = validateExtensionHeader(data);
    const source = bundleEntry(entryOrContext, header.runtime ?? "sandbox");
    pkg = validatePlugin({ ...data, source });
  } else {
    pkg = validatePlugin(data);
  }

  const res = pkg.runtime === "host"
    ? await runHostLocal(pkg.source, ctx, pkg.permissions ?? [])
    : await runSandbox(pkg.source, ctx);

  console.log(JSON.stringify({
    runtime: pkg.runtime ?? "sandbox",
    durationMs: res.durationMs,
    sourceBytes: res.sourceBytes,
    output: res.output,
    ...(Object.keys(res.storage).length ? { storage: res.storage } : {}),
    ...(res.actions.length ? { actions: res.actions } : {}),
  }, null, 2));
}

new Command("workbench-run")
  .description("使用内置 QuickJS 或受限 Node 沙箱在本地试跑扩展插件")
  .argument("<manifest-or-package.json>", "清单或打包后的 JSON")
  .argument("[entry]", "入口源码（.ts / .js）；传入已打包 JSON 时可省略")
  .option("-c, --context <context.json>", "自定义 Context JSON 文件")
  .action(runCommand)
  .parseAsync()
  .catch((error) => { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; });
