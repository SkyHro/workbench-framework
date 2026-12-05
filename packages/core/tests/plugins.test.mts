import { readFileSync } from "node:fs";
import type { Manifest } from "@skyhro/workbench-plugin-contract";
import { createRequire } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { serve } from "@skyhro/workbench-market/server";

function theme(plugin: Manifest | null) {
  assert.ok(plugin?.kind === "appearance.theme");
  return plugin;
}

const require = createRequire(import.meta.url);
const { PluginRegistry } = require("../dist/cjs/main/plugins") as typeof import("../src/main/plugins");
const custom = require("../../plugin-sdk/examples/theme.plugin.json");
const packId = "workbench.palettes";

test("目录不下载包；试用不落盘；切换、重启及卸载", async (t) => {
  const db = new DatabaseSync(":memory:");
  const { server, url } = await serve();
  t.after(() => server.close());
  const original = process.env.WORKBENCH_MARKET_URL;
  process.env.WORKBENCH_MARKET_URL = url;
  t.after(() => {
    if (original) process.env.WORKBENCH_MARKET_URL = original;
    else delete process.env.WORKBENCH_MARKET_URL;
  });
  let reads = 0;
  server.on("request", () => reads++);
  const registry = new PluginRegistry(db);
  assert.equal(registry.list().length, 3);
  assert.equal(reads, 0);
  const preview = await registry.preview(packId);
  assert.ok(preview?.kind === "appearance.theme");
  assert.equal(preview.variants!.length, 4);
  assert.equal(reads, 1);
  assert.equal(registry.list()[0].installed, null);
  await registry.change(packId, "install", "陶土");
  assert.equal(reads, 2);
  await registry.change(packId, "select", "森林");
  assert.equal(theme(new PluginRegistry(db).list()[0].installed).selected, "森林");
  await registry.change(packId, "disable");
  await registry.change(packId, "enable");
  assert.equal(reads, 2);
  const reject = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("{}"),
  );
  await assert.rejects(registry.change(packId, "install"), /摘要/);
  assert.equal(theme(registry.list()[0].installed).selected, "森林");
  reject.mock.restore();
  await registry.change(packId, "uninstall");
  assert.equal(registry.list()[0].installed, null);
});

test("本地导入、校验失败和版本回退", async () => {
  const registry = new PluginRegistry(new DatabaseSync(":memory:"));
  registry.import(custom);
  await registry.change(custom.id, "install");
  const next = { ...custom, version: "2.0.0" };
  registry.import(next);
  assert.throws(() => registry.import({ ...next, apiVersion: 99 }));
  assert.throws(() =>
    registry.import({ ...next, light: { ...next.light, fg: next.light.bg } }),
  );
  assert.throws(() => registry.import({ ...next, id: packId }));
  await registry.change(custom.id, "install");
  await registry.change(custom.id, "rollback");
  assert.equal(
    (registry.list().find((p) => p.manifest.id === custom.id)!.installed)!.version,
    custom.version,
  );
});

test("刷新后撤回官方版本，保留已安装副本和官方命名空间", async (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const registry = new PluginRegistry(db);
  const bytes = readFileSync(require.resolve("../../market/assets/plugins/workbench.palettes-2.0.0.json"));
  t.mock.method(globalThis, "fetch", async (url: URL) => new Response(url.pathname.endsWith("/index.json")
    ? JSON.stringify({ schemaVersion: 1, plugins: [] }) : bytes));
  await registry.change(packId, "install");
  const rows = await registry.refreshMarket();
  assert.equal(rows.length, 1);
  const withdrawn = rows.find(row => row.manifest.id === packId)!;
  assert.equal(withdrawn.enabled, true);
  assert.equal(withdrawn.available, false);
  await assert.rejects(registry.change(packId, "install"));
  assert.throws(() => registry.import({ ...custom, id: "workbench.sketch" }));
});

test("市场手绘风格按需下载，离线恢复，与配色独立", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const registry = new PluginRegistry(db);
  const id = "workbench.sketch";
  const fixture = require("../../market/assets/plugins/workbench.sketch-1.1.0.json");
  const index = require("@skyhro/workbench-plugin-contract/catalog.json");
  const requests: string[] = [];
  const bytes = readFileSync(require.resolve("../../market/assets/plugins/workbench.sketch-1.1.0.json"));
  let offline = false;
  t.mock.method(globalThis, "fetch", async (url: URL) => {
    if (offline) throw new Error("offline");
    requests.push(url.pathname.split("/").pop()!);
    return new Response(url.pathname.endsWith("/index.json") ? JSON.stringify({ schemaVersion: 1, plugins: index }) : bytes);
  });
  await registry.refreshMarket();
  assert.deepEqual(requests, ["index.json"]);
  const style = () => new PluginRegistry(db).list().find(row => row.manifest.id === id);
  assert.equal(style()!.installed, null);
  registry.import(custom);
  await registry.change(custom.id, "install");
  await registry.change(id, "install");
  assert.deepEqual(requests, ["index.json", "workbench.sketch-1.1.0.json"]);
  const sketch = style()!.installed;
  assert.ok(sketch && "ink" in sketch);
  assert.deepEqual(sketch.ink, fixture.ink);
  offline = true;
  const offlineStyle = style()!.installed;
  assert.ok(offlineStyle && "preset" in offlineStyle);
  assert.equal(offlineStyle.preset, "sketch");
  assert.equal(style()!.enabled, true);
  await registry.change(id, "disable");
  assert.equal(style()!.enabled, false);
  await registry.change(id, "enable");
  assert.equal(style()!.enabled, true);
  await registry.change(id, "uninstall");
  assert.equal(style()!.installed, null);
  await assert.rejects(registry.change(id, "install"), /下载失败/);
  assert.equal(registry.list().find(row => row.manifest.id === custom.id)!.enabled, true);
});
