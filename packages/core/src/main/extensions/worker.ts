import { parentPort, workerData } from "node:worker_threads";
import { newQuickJSWASMModuleFromVariant } from "quickjs-emscripten-core";
import release from "@jitl/quickjs-wasmfile-release-sync";
import { formatQuickJSError, normalizePluginOutput } from "@skyhro/workbench-plugin-sdk/node";

async function run() {
  const variant = ((release as unknown as { default?: unknown }).default ?? release) as Parameters<typeof newQuickJSWASMModuleFromVariant>[0];
  const engine = await newQuickJSWASMModuleFromVariant(variant);
  const vm = engine.newContext();
  try {
    const deadline = Date.now() + 400;
    vm.runtime.setMemoryLimit(8 * 1024 * 1024);
    vm.runtime.setMaxStackSize(256 * 1024);
    vm.runtime.setInterruptHandler(() => Date.now() >= deadline);
    const context = JSON.stringify(workerData.context);
    const result = vm.evalCode(workerData.source + "\n;JSON.stringify(activate(" + context + "))", "plugin.js", { type: "global" });
    if (result.error) {
      const detail = formatQuickJSError(vm, result.error);
      result.error.dispose();
      throw new Error(Date.now() >= deadline ? "插件运行超过时间限制 (400 ms)" : detail);
    }
    try {
      const rawJson = vm.getString(result.value);
      if (rawJson === "undefined") throw new Error("插件必须返回文本或 StructuredView 对象");
      const output = normalizePluginOutput(JSON.parse(rawJson));
      parentPort!.postMessage({ output });
    } finally {
      result.value.dispose();
    }
  } finally {
    vm.dispose();
  }
}

run().catch((error) => parentPort!.postMessage({ error: String(error.message) }));
