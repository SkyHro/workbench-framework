#!/usr/bin/env node
import { Command } from "commander";
import { readFile, writeFile } from "node:fs/promises";
import { bundleEntry } from "./bundle.js";
import { validateExtensionHeader, validatePlugin } from "./index.js";

new Command("workbench-pack")
  .description("将插件清单（与入口脚本）打包为工作台插件包 JSON")
  .argument("<manifest.json>", "插件清单路径")
  .argument("<entry-or-output.json>", "入口脚本（.ts/.js）或声明式插件输出路径")
  .argument("[output.json]", "输出插件包 JSON 路径")
  .action(async (manifest: string, second: string, third?: string) => {
    const metadata = JSON.parse(await readFile(manifest, "utf8"));
    if (third === undefined) {
      if (metadata.kind === "extension") {
        throw new Error("extension 插件需提供 <manifest.json> <entry> <output.json>");
      }
      await writeFile(second, JSON.stringify(metadata));
      console.log(second);
      return;
    }
    const header = validateExtensionHeader(metadata);
    const source = bundleEntry(second, header.runtime ?? "sandbox");
    const plugin = validatePlugin({ ...metadata, source });
    await writeFile(third, JSON.stringify(plugin));
    console.log(third);
  })
  .parseAsync()
  .catch((error) => { console.error(error.message); process.exitCode = 1; });
