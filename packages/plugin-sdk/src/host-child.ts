import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import vm from "node:vm";

const req = createRequire(import.meta.url);

interface RpcPending {
  resolve: (v: unknown) => void;
  reject: (e: Error) => void;
}

const pendingRpc = new Map<number, RpcPending>();
let rpcSeq = 0;

function callHost(method: string, args: unknown[]): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const id = ++rpcSeq;
    pendingRpc.set(id, { resolve, reject });
    process.send!({ type: "rpc", id, method, args });
  });
}

process.on("message", async (msg: any) => {
  if (msg?.type === "rpc-result") {
    const slot = pendingRpc.get(msg.id);
    if (!slot) return;
    pendingRpc.delete(msg.id);
    if (msg.error) slot.reject(new Error(msg.error));
    else slot.resolve(msg.result);
    return;
  }
  if (msg?.type !== "exec") return;
  try {
    const mod = { exports: {} as Record<string, unknown> };
    const localRequire = (id: string) => req(id);
    const fn = new Function("exports", "require", "module", "__filename", "__dirname", msg.source);
    const filename = path.resolve(msg.filename || "plugin.cjs");
    fn(mod.exports, localRequire, mod, filename, path.dirname(filename));
    const activate = typeof mod.exports === "function" ? mod.exports : mod.exports.activate ?? mod.exports.default;
    if (typeof activate !== "function") throw new Error("host 插件必须导出 activate 函数");
    const api = {
      storage: {
        get: (key: string) => callHost("storage.get", [key]),
        set: (key: string, value: string) => callHost("storage.set", [key, value]),
        delete: (key: string) => callHost("storage.delete", [key]),
        list: () => callHost("storage.list", []),
      },
      workbench: {
        refresh: () => callHost("workbench.refresh", []),
        navigate: (page: string, targetId?: string) => callHost("workbench.navigate", [page, targetId]),
        notify: (message: string) => callHost("workbench.notify", [message]),
      },
    };
    const output = await Promise.resolve((activate as Function)(msg.context, api));
    process.send!({ type: "done", output });
  } catch (err) {
    const error = err instanceof Error ? (err.stack || err.message) : String(err);
    process.send!({ type: "done", error });
  }
});

// Touch vm so unused import lint doesn't trigger if needed.
void vm;
void readFileSync;
