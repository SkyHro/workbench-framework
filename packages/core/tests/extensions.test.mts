import { createRequire } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { bundleEntry } from "@skyhro/workbench-plugin-sdk/node";

const require = createRequire(import.meta.url);
const { PluginRegistry } = require("../dist/cjs/main/plugins") as typeof import("../src/main/plugins");
const { runContribution, resolveContribution } = require("../dist/cjs/main/extensions/runtime") as typeof import("../src/main/extensions/runtime");

const sample = {
  ...require("../../plugin-sdk/examples/workspace-overview/manifest.json"),
  source: bundleEntry(require.resolve("../../plugin-sdk/examples/workspace-overview/activate.ts"), "sandbox"),
};

const sampleItem: import("../src/shared/model").CorePluginItem = {
  id: "sample",
  name: "测试条目",
  description: "示例描述",
  category: "示例",
  tags: ["tag1", "tag2"],
  updatedAt: "2026-12-05T00:00:00Z",
};

test("外部插件按已安装版本、位置及启用状态解析", async () => {
  const db = new DatabaseSync(":memory:");
  const registry = new PluginRegistry(db);
  const resolve = (slot: import("@skyhro/workbench-plugin-sdk").Slot = "item.detail") =>
    resolveContribution(registry.list(), slot, sample.id, "item-summary");
  registry.import(sample);
  assert.throws(resolve);
  await registry.change(sample.id, "install");
  assert.throws(() => resolve("item.actions"));
  registry.import({ ...sample, version: "1.1.0", source: 'function activate() { return "updated" }' });
  assert.equal(resolve().plugin.version, "1.0.0");
  const { plugin, item } = resolve();
  const out: any = await runContribution(plugin, item, sampleItem);
  assert.equal(out.kind, "structured");
  assert.equal(out.blocks[0].value, 2);
  await registry.change(sample.id, "install");
  assert.equal(resolve().plugin.version, "1.1.0");
  await registry.change(sample.id, "rollback");
  assert.equal(resolve().plugin.version, "1.0.0");
  await registry.change(sample.id, "disable");
  assert.throws(resolve);
  await registry.change(sample.id, "enable");
  assert.ok(resolveContribution(new PluginRegistry(db).list(), item.slot, sample.id, item.id));
  await registry.change(sample.id, "uninstall");
  assert.throws(resolve);
  db.close();
});

test("宿主拒绝未知位置、重复贡献和不兼容的包", () => {
  const registry = new PluginRegistry(new DatabaseSync(":memory:"));
  for (const changes of [
    { contributions: [{ ...sample.contributions[0], slot: "unknown" }] },
    { contributions: [sample.contributions[0], sample.contributions[0]] },
    { contributions: [{ ...sample.contributions[0], type: "unknown" }] },
    { apiVersion: 3 }, { kind: "unknown" }, { source: "" }, { trial: true },
  ]) assert.throws(() => registry.import({ ...sample, ...changes }));
});

test("插件隔离执行、限时与错误恢复", async () => {
  const run = (body: string) =>
    runContribution({ ...sample, source: "function activate(ctx) {" + body + "}" }, sample.contributions[0], sampleItem);
  assert.equal(
    await run('return [typeof process, typeof require, typeof fetch, ctx.item.name].join("/")'),
    "undefined/undefined/undefined/测试条目",
  );
  await assert.rejects(run("while (true) {}"), /时间限制|超时/);
  await assert.rejects(run("return 42"), /返回文本/);
  assert.equal(await run('return "ok"'), "ok");
});

test("本地插件按实际客户端版本检查上下界，包含历史包", async () => {
  const db = new DatabaseSync(":memory:");
  const client = new PluginRegistry(db, "1.4.0");
  const incompatible = new PluginRegistry(db, "2.0.0");
  const plugin = { ...sample, engines: { workbench: ">=1.4.0 <2.0.0" } };
  client.import(plugin);
  await client.change(plugin.id, "install");
  assert.equal(client.list().find(p => p.manifest.id === plugin.id)!.enabled, true);
  const paused = incompatible.list().find(p => p.manifest.id === plugin.id)!;
  assert.equal(paused.enabled, false);
  assert.ok(paused.installed);
  assert.throws(() => resolveContribution(incompatible.list(), "item.detail", plugin.id, "item-summary"));
  await assert.rejects(incompatible.change(plugin.id, "install"), /插件需要/);
  await incompatible.change(plugin.id, "uninstall");
  const legacy = { ...sample, id: "classic.sample", engines: undefined };
  const original = new PluginRegistry(db, "0.1.0");
  original.import(legacy);
  await original.change(legacy.id, "install");
  assert.equal(incompatible.list().find(p => p.manifest.id === legacy.id)!.enabled, false);
  db.close();
});
