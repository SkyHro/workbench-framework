import { fork } from "node:child_process";
import * as path from "node:path";
import type { Context, Extension, PluginOutput, Slot } from "@skyhro/workbench-plugin-sdk";
import { normalizePluginOutput, permissionExecArgv } from "@skyhro/workbench-plugin-sdk/node";
import { tMain } from "../i18n";
import type { PluginRegistry } from "../plugins";

export interface ExtensionEffects {
  refresh?: boolean;
  notifications?: string[];
  navigate?: { page: string; targetId?: string };
}

export interface HostRunResponse {
  output: PluginOutput;
  effects: ExtensionEffects;
}

export function runHostExtension(
  plugin: Extension,
  context: Context<Slot>,
  plugins?: PluginRegistry,
  onRefresh?: () => Promise<void>,
): Promise<HostRunResponse> {
  if (!plugins) throw new Error(tMain("main.ext.hostMissingStore"));
  const missing = plugins.permissions.missing(plugin);
  if (missing.length) {
    throw new Error(tMain("main.ext.missingPermissions", { perms: missing.join("、") }));
  }
  const childPath = path.join(path.dirname(require.resolve("@skyhro/workbench-plugin-sdk/node")), "host-child.js");
  const readRoots = [path.dirname(childPath)];
  const execArgv = permissionExecArgv(plugin.permissions ?? [], readRoots);
  const effects: ExtensionEffects = {};
  const grantedSet = new Set(plugins.permissions.grantedList(plugin.id));

  return new Promise((resolve, reject) => {
    const child = fork(childPath, [], {
      execArgv,
      env: { PATH: process.env.PATH || "", ELECTRON_RUN_AS_NODE: "1" },
    });
    const timeout = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(tMain("main.ext.hostTimeout")));
    }, 15000);

    child.on("message", async (msg: any) => {
      if (msg?.type === "rpc") {
        try {
          let result: unknown = null;
          if (msg.method === "storage.get") result = plugins.storageGet(plugin.id, String(msg.args[0]));
          else if (msg.method === "storage.set") plugins.storageSet(plugin.id, String(msg.args[0]), String(msg.args[1]));
          else if (msg.method === "storage.delete") plugins.storageDelete(plugin.id, String(msg.args[0]));
          else if (msg.method === "storage.list") result = plugins.storageList(plugin.id);
          else if (msg.method.startsWith("workbench.")) {
            if (!grantedSet.has("workbench.write")) throw new Error(tMain("main.ext.missingWritePerm"));
            if (msg.method === "workbench.refresh") {
              effects.refresh = true;
              if (onRefresh) await onRefresh();
            } else if (msg.method === "workbench.navigate") {
              effects.navigate = { page: String(msg.args[0]), ...(msg.args[1] ? { targetId: String(msg.args[1]) } : {}) };
            } else if (msg.method === "workbench.notify") {
              const message = String(msg.args[0] ?? "").trim();
              if (message) {
                effects.notifications = [...(effects.notifications ?? []), message];
              }
            }
          }
          child.send({ type: "rpc-result", id: msg.id, result });
        } catch (err) {
          child.send({ type: "rpc-result", id: msg.id, error: err instanceof Error ? err.message : String(err) });
        }
        return;
      }
      if (msg?.type === "done") {
        clearTimeout(timeout);
        child.kill();
        if (msg.error) reject(new Error(String(msg.error)));
        else {
          try {
            resolve({ output: normalizePluginOutput(msg.output), effects });
          } catch (err) {
            reject(err);
          }
        }
      }
    });
    child.once("error", (err) => { clearTimeout(timeout); reject(err); });
    child.send({ type: "exec", source: plugin.source, context, filename: plugin.id + ".cjs" });
  });
}
