#!/usr/bin/env node
import { Command } from "commander";
import { readFile } from "node:fs/promises";
import { bundleEntry } from "./bundle.js";
import { isRecord, MAX_PACKAGE_BYTES, validateExtensionHeader, validatePlugin } from "./index.js";

function luminance(hex: string) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function checkPalette(p: unknown) {
  const keys = ["bg", "panel", "fg", "muted", "accent", "line"] as const;
  if (!isRecord(p) || keys.some((k) => typeof p[k] !== "string" || !/^#[\da-f]{6}$/i.test(String(p[k])))) {
    throw new Error("每套配色需要六个 #RRGGBB 语义色");
  }
  for (const fg of [p.fg, p.muted, p.accent] as const) {
    for (const bg of [p.bg, p.panel] as const) {
      const [a, b] = [luminance(String(fg)), luminance(String(bg))].sort((x, y) => y - x);
      if ((a + 0.05) / (b + 0.05) < 4.5) throw new Error("配色的文字对比度须达到 4.5:1");
    }
  }
}

function checkLocalePack(data: Record<string, unknown>) {
  if (data.apiVersion !== 4 || typeof data.trial !== "boolean") throw new Error("语言包 API 或 trial 无效");
  if (!Array.isArray(data.locales) || !data.locales.length || data.locales.length > 64) {
    throw new Error("语言包需包含 1 至 64 个语种条目");
  }
  const seen = new Set<string>();
  for (const item of data.locales) {
    if (!isRecord(item) || typeof item.locale !== "string" || !/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(item.locale.trim())) {
      throw new Error("语种代码无效");
    }
    const locale = item.locale.trim();
    if (seen.has(locale)) throw new Error("语种代码重复：" + locale);
    seen.add(locale);
    if (typeof item.label !== "string" || !item.label.trim() || !isRecord(item.messages)) {
      throw new Error("语种显示名或词条字典无效：" + locale);
    }
    for (const [k, v] of Object.entries(item.messages)) {
      if (!k.trim() || typeof v !== "string") throw new Error("语种词条无效：" + locale + " -> " + k);
    }
  }
  if (data.selected !== undefined && (typeof data.selected !== "string" || !seen.has(data.selected))) {
    throw new Error("默认选中语种不在语言包内");
  }
  if (Buffer.byteLength(JSON.stringify(data)) > MAX_PACKAGE_BYTES) throw new Error("插件包超过 2 MiB");
}

async function checkCommand(manifestPath: string, entryPath?: string) {
  const data = JSON.parse(await readFile(manifestPath, "utf8"));
  if (!isRecord(data)) throw new Error("插件清单无效");
  if (data.kind === "extension") {
    if (entryPath) {
      const header = validateExtensionHeader(data);
      const source = bundleEntry(entryPath, header.runtime ?? "sandbox");
      const pkg = validatePlugin({ ...data, source });
      console.log("校验通过", pkg.kind, pkg.id, pkg.version, "runtime=" + (pkg.runtime ?? "sandbox"), "bytes=" + Buffer.byteLength(JSON.stringify(pkg)));
      return;
    }
    const pkg = validatePlugin(data);
    console.log("校验通过", pkg.kind, pkg.id, pkg.version, "runtime=" + (pkg.runtime ?? "sandbox"));
    return;
  }
  if (typeof data.id !== "string" || typeof data.version !== "string" || typeof data.publisher !== "string") {
    throw new Error("清单缺少 id / version / publisher");
  }
  if (data.kind === "appearance.theme") {
    if (data.apiVersion !== 1 || typeof data.trial !== "boolean") throw new Error("主题 API 或 trial 无效");
    checkPalette(data.light);
    checkPalette(data.dark);
  } else if (data.kind === "appearance.style") {
    if (data.apiVersion !== 3 || data.trial !== false || !["sketch", "clean", "compact"].includes(String(data.preset))) {
      throw new Error("界面风格配置无效");
    }
  } else if (data.kind === "i18n.locale") {
    checkLocalePack(data);
  } else {
    throw new Error("未知插件类型 " + String(data.kind));
  }
  console.log("校验通过", data.kind, data.id, data.version);
}

new Command("workbench-check")
  .description("校验工作台插件清单或已打包插件包")
  .argument("<manifest-or-package.json>", "清单或插件包 JSON")
  .argument("[entry]", "可选入口脚本（.ts / .js）")
  .action(checkCommand)
  .parseAsync()
  .catch((error) => { console.error(error.message); process.exitCode = 1; });
