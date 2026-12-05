import { buildSync } from "esbuild";
import { readFileSync } from "node:fs";
import type { RuntimeKind } from "./types.js";

const LEGACY_PATTERN = /\b(?:import|export|module\.exports|exports\.)\b/;

export function bundleEntry(entryPath: string, runtime: RuntimeKind = "sandbox"): string {
  const raw = readFileSync(entryPath, "utf8");
  if (runtime === "sandbox" && entryPath.endsWith(".js") && !LEGACY_PATTERN.test(raw) && /\bfunction\s+activate\b/.test(raw)) {
    return raw;
  }
  const isHost = runtime === "host";
  const result = buildSync({
    entryPoints: [entryPath],
    bundle: true,
    write: false,
    format: isHost ? "cjs" : "iife",
    ...(isHost ? {} : { globalName: "__wbPlugin" }),
    platform: isHost ? "node" : "neutral",
    mainFields: isHost ? ["main", "module"] : ["module", "main"],
    target: [isHost ? "node22" : "es2022"],
  });
  const code = result.outputFiles[0]?.text ?? "";
  if (isHost) return code;
  return [
    code,
    "function activate(context, api) {",
    "  var fn = typeof __wbPlugin === 'function' ? __wbPlugin : (__wbPlugin && (__wbPlugin.activate || __wbPlugin.default));",
    "  if (typeof fn !== 'function') throw new Error('入口脚本必须导出 activate 函数');",
    "  return fn(context, api);",
    "}",
  ].join("\n");
}
