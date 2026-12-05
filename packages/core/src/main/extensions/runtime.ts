import { Worker } from "node:worker_threads";
import * as path from "node:path";
import type { Context, Contribution, Extension, PluginOutput, Slot } from "@skyhro/workbench-plugin-sdk";
import type { CorePluginItem } from "../../shared/model";
import { tMain } from "../i18n";
import type { Listing } from "../plugins";
import { buildPluginContext, type ContextBuildInput } from "./context";
import { runHostExtension, type ExtensionEffects } from "./host-runner";

export type { ExtensionEffects } from "./host-runner";

export interface ExtensionExecutionResult {
  output: PluginOutput;
  effects: ExtensionEffects;
}

export function resolveContribution(rows: Listing[], slot: unknown, pluginId: unknown, id: unknown) {
  const plugin = rows.find((row) => row.enabled && row.installed?.id === pluginId)?.installed;
  const item = plugin?.kind === "extension" && plugin.contributions.find((c) => c.slot === slot && c.id === id);
  if (!item || plugin.kind !== "extension") throw new Error(tMain("main.ext.notEnabled"));
  return { plugin, item };
}

let pending: Promise<unknown> = Promise.resolve();
let queued = 0;

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  if (queued >= 64) return Promise.reject(new Error(tMain("main.ext.queueFull")));
  queued++;
  const run = pending.then(task);
  pending = run.catch(() => {});
  return run.finally(() => { queued--; });
}

function isCorePluginItem(value: CorePluginItem | ContextBuildInput): value is CorePluginItem {
  return "id" in value && "name" in value && "tags" in value;
}

export async function runContributionWithEffects(
  plugin: Extension,
  item: Contribution,
  input: CorePluginItem | ContextBuildInput,
  onRefresh?: () => Promise<void>,
): Promise<ExtensionExecutionResult> {
  const buildInput: ContextBuildInput = isCorePluginItem(input) ? { item: input } : input;
  const context = await buildPluginContext(plugin, item.slot, item.id, buildInput);
  if (Buffer.byteLength(JSON.stringify(context)) > 512 * 1024) {
    throw new Error(tMain("main.ext.contextTooLarge"));
  }
  return enqueue(async () => {
    if (plugin.runtime === "host") {
      return runHostExtension(plugin, context, buildInput.plugins, onRefresh);
    }
    const output = await executeSandbox(plugin, context);
    return { output, effects: {} };
  });
}

export async function runContribution(
  plugin: Extension,
  item: Contribution,
  input: CorePluginItem | ContextBuildInput,
): Promise<PluginOutput> {
  const res = await runContributionWithEffects(plugin, item, input);
  return res.output;
}

function executeSandbox(plugin: Extension, context: Context<Slot>): Promise<PluginOutput> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(path.join(__dirname, "worker.js"), {
      workerData: { context, source: plugin.source },
    });
    const timeout = setTimeout(() => {
      reject(new Error(tMain("main.ext.timeout")));
      void worker.terminate();
    }, 5000);
    worker.once("message", (result) => {
      clearTimeout(timeout);
      if (result.error) reject(new Error(result.error));
      else resolve(result.output);
      void worker.terminate();
    });
    worker.once("error", reject);
    worker.once("exit", () => {
      clearTimeout(timeout);
      reject(new Error(tMain("main.ext.exited")));
    });
  });
}
