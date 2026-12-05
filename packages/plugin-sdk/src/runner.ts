import { fork } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { newQuickJSWASMModuleFromVariant } from "quickjs-emscripten-core";
import release from "@jitl/quickjs-wasmfile-release-sync";
import { isRecord } from "./guards.js";
import { validateStructuredView } from "./view.js";
import type { Context, PermissionSpec, PluginOutput } from "./types.js";

export interface LocalRunResult {
  output: PluginOutput;
  durationMs: number;
  sourceBytes: number;
  storage: Record<string, string>;
  actions: { method: string; args: unknown[] }[];
}

export function normalizePluginOutput(raw: unknown): PluginOutput {
  if (typeof raw === "string") {
    if (raw.length > 64000) throw new Error("插件输出超过 64000 字符");
    return raw;
  }
  if (!isRecord(raw)) throw new Error("插件必须返回文本或 StructuredView 对象");
  return validateStructuredView(raw);
}

export function formatQuickJSError(vm: { dump: (h: any) => unknown }, errorHandle: any): string {
  const dumped = vm.dump(errorHandle) as Record<string, unknown> | string;
  if (typeof dumped === "string") return dumped;
  const name = typeof dumped?.name === "string" ? dumped.name : "Error";
  const message = typeof dumped?.message === "string" ? dumped.message : JSON.stringify(dumped);
  const stack = typeof dumped?.stack === "string" ? "\n" + dumped.stack.trim() : "";
  return `${name}: ${message}${stack}`;
}

export async function runSandbox(source: string, context: Context, timeoutMs = 400): Promise<LocalRunResult> {
  const started = Date.now();
  const variant = ((release as unknown as { default?: unknown }).default ?? release) as Parameters<typeof newQuickJSWASMModuleFromVariant>[0];
  const engine = await newQuickJSWASMModuleFromVariant(variant);
  const vm = engine.newContext();
  try {
    const deadline = Date.now() + timeoutMs;
    vm.runtime.setMemoryLimit(8 * 1024 * 1024);
    vm.runtime.setMaxStackSize(256 * 1024);
    vm.runtime.setInterruptHandler(() => Date.now() >= deadline);
    const payload = JSON.stringify(context);
    const evalScript = source + "\n;JSON.stringify(activate(" + payload + "))";
    const result = vm.evalCode(evalScript, "plugin.js", { type: "global" });
    if (result.error) {
      const detail = formatQuickJSError(vm, result.error);
      result.error.dispose();
      throw new Error(Date.now() >= deadline ? "插件执行超过时间限制 (" + timeoutMs + " ms)" : detail);
    }
    try {
      const rawJson = vm.getString(result.value);
      if (rawJson === "undefined") throw new Error("插件必须返回字符串或 StructuredView 对象");
      const output = normalizePluginOutput(JSON.parse(rawJson));
      return { output, durationMs: Date.now() - started, sourceBytes: Buffer.byteLength(source), storage: {}, actions: [] };
    } finally {
      result.value.dispose();
    }
  } finally {
    vm.dispose();
  }
}

export function permissionExecArgv(permissions: readonly PermissionSpec[] = [], defaultReadRoots: string[] = []): string[] {
  const args = ["--permission"];
  const readPaths = new Set(defaultReadRoots);
  const writePaths = new Set<string>();
  let allowExec = false;
  for (const p of permissions) {
    if (p.kind === "fs.read") readPaths.add(p.scope || "*");
    if (p.kind === "fs.write") writePaths.add(p.scope || "*");
    if (p.kind === "process.exec") allowExec = true;
  }
  if (readPaths.size) args.push("--allow-fs-read=" + [...readPaths].join(","));
  if (writePaths.size) args.push("--allow-fs-write=" + [...writePaths].join(","));
  if (allowExec) args.push("--allow-child-process");
  return args;
}

export function runHostLocal(
  source: string,
  context: Context,
  permissions: readonly PermissionSpec[] = [],
  timeoutMs = 15000,
): Promise<LocalRunResult> {
  const started = Date.now();
  const childPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "host-child.js");
  const storage: Record<string, string> = {};
  const actions: { method: string; args: unknown[] }[] = [];
  const execArgv = permissionExecArgv(permissions, [path.dirname(childPath)]);
  return new Promise((resolve, reject) => {
    const child = fork(childPath, [], { execArgv, env: { PATH: process.env.PATH || "", ELECTRON_RUN_AS_NODE: "1" } });
    const timer = setTimeout(() => { child.kill("SIGKILL"); reject(new Error("host 插件执行超时")); }, timeoutMs);
    child.on("message", (msg: any) => {
      if (msg?.type === "rpc") {
        try {
          let result: unknown = null;
          if (msg.method === "storage.get") result = storage[String(msg.args[0])] ?? null;
          else if (msg.method === "storage.set") storage[String(msg.args[0])] = String(msg.args[1]);
          else if (msg.method === "storage.delete") delete storage[String(msg.args[0])];
          else if (msg.method === "storage.list") result = Object.keys(storage);
          else if (msg.method.startsWith("workbench.")) {
            if (!permissions.some((p) => p.kind === "workbench.write")) throw new Error("缺少 workbench.write 权限");
            actions.push({ method: msg.method, args: msg.args });
            result = undefined;
          }
          child.send({ type: "rpc-result", id: msg.id, result });
        } catch (e) {
          child.send({ type: "rpc-result", id: msg.id, error: e instanceof Error ? e.message : String(e) });
        }
        return;
      }
      if (msg?.type === "done") {
        clearTimeout(timer);
        child.kill();
        if (msg.error) reject(new Error(String(msg.error)));
        else {
          try {
            resolve({ output: normalizePluginOutput(msg.output), durationMs: Date.now() - started, sourceBytes: Buffer.byteLength(source), storage, actions });
          } catch (e) { reject(e); }
        }
      }
    });
    child.once("error", (e) => { clearTimeout(timer); reject(e); });
    child.send({ type: "exec", source, context, filename: "plugin.cjs" });
  });
}
