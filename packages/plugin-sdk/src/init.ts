#!/usr/bin/env node
import { Command } from "commander";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

type TemplateKind = "sandbox" | "host" | "theme" | "style" | "locale";

async function scaffold(dir: string, opts: { template: TemplateKind; id: string }) {
  await mkdir(dir, { recursive: true });
  const kind = opts.template;
  if (kind === "theme" || kind === "style" || kind === "locale") {
    const manifest = kind === "theme"
      ? { id: opts.id, name: "示例配色", description: "浅色与深色语义配色。", publisher: "作者", version: "1.0.0", apiVersion: 1, kind: "appearance.theme", trial: true,
          light: { bg: "#f4f6f7", panel: "#ffffff", fg: "#18292d", muted: "#506368", accent: "#006b63", line: "#c4d2d3" },
          dark: { bg: "#152225", panel: "#1d3034", fg: "#edf6f4", muted: "#b2c7c6", accent: "#80dfcc", line: "#4e6567" } }
      : kind === "style"
      ? { id: opts.id, name: "清晰布局风格", description: "使用现代极简卡片圆角与紧凑间距。", publisher: "作者", version: "1.0.0", apiVersion: 3, kind: "appearance.style", trial: false, preset: "clean", tokens: { radius: 8, borderWidth: 1, spacing: "normal", fontPreset: "system" } }
      : {
          id: opts.id,
          name: "示例多语言包",
          description: "为工作台提供多种界面语言切换。",
          publisher: "作者",
          version: "1.0.0",
          apiVersion: 4,
          kind: "i18n.locale",
          trial: true,
          selected: "en-US",
          locales: [
            { locale: "en-US", label: "English (US)", arcoLocale: "en-US", dir: "ltr", messages: { "app.title": "Workbench" } },
            { locale: "zh-TW", label: "繁體中文", arcoLocale: "zh-TW", dir: "ltr", messages: { "app.title": "桌面工作台" } },
          ],
        };
    await writeFile(path.join(dir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
    console.log("已初始化", kind, "模板到", dir);
    return;
  }

  const isHost = kind === "host";
  const manifest = {
    apiVersion: 2,
    engines: { workbench: ">=0.1.0 <0.2.0" },
    kind: "extension",
    trial: false,
    id: opts.id,
    version: "1.0.0",
    name: isHost ? "外部扩展插件" : "工作区概览扩展",
    publisher: "作者",
    description: isHost ? "使用 Node 权限运行扩展逻辑。" : "在条目详情与工作台展示结构化信息。",
    ...(isHost ? { runtime: "host", permissions: [{ kind: "workbench.write", reason: "触发通知与导航动作" }] } : {}),
    settings: [{ id: "minTags", label: "最少标签数阈值", type: "number", defaultValue: 0 }],
    contributions: [{ id: "summary", slot: "item.detail", type: "panel", title: "条目概览" }],
  };
  await writeFile(path.join(dir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  await mkdir(path.join(dir, "src"), { recursive: true });
  const source = [
    'import type { Context, HostApi, StructuredView } from "@skyhro/workbench-plugin-sdk";',
    "",
    isHost
      ? "export async function activate(context: Context, api?: HostApi): Promise<StructuredView> {"
      : "export function activate(context: Context): StructuredView {",
    "  const item = context.item;",
    '  const name = item?.name ?? "工作区";',
    "  const tags = item?.tags ?? [];",
    ...(isHost ? ['  if (api) await api.storage.set("lastItem", name);'] : []),
    "  return {",
    '    kind: "structured",',
    "    blocks: [",
    '      { kind: "metric", label: "标签数量", value: tags.length, tone: tags.length ? "ok" : "info" },',
    '      { kind: "markdown", content: `**${name}** 当前包含 ${tags.length} 个标签。` },',
    "    ],",
    "  };",
    "}",
    "",
  ].join("\n");
  await writeFile(path.join(dir, "src/activate.ts"), source);
  await writeFile(path.join(dir, "package.json"), JSON.stringify({
    name: opts.id.replace(/\./g, "-"),
    version: "1.0.0",
    private: true,
    type: "module",
    scripts: {
      check: "workbench-check manifest.json src/activate.ts",
      run: "workbench-run manifest.json src/activate.ts",
      pack: `workbench-pack manifest.json src/activate.ts ${opts.id}-1.0.0.json`,
    },
  }, null, 2) + "\n");
  console.log("已初始化", kind, "模板到", dir);
}

new Command("workbench-init")
  .description("创建桌面工作台插件脚手架工程")
  .argument("<dir>", "目标目录")
  .option("-t, --template <kind>", "模板类型：sandbox | host | theme | style | locale", "sandbox")
  .option("--id <id>", "插件 ID（命名空间.插件名）", "team.sample")
  .action(scaffold)
  .parseAsync()
  .catch((error) => { console.error(error.message); process.exitCode = 1; });
