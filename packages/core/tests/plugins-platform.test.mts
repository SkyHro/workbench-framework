import { createRequire } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const { CoreStore } = require("../dist/cjs/main/store") as typeof import("../src/main/store");
const { runContributionWithEffects } = require("../dist/cjs/main/extensions/runtime") as typeof import("../src/main/extensions/runtime");

const sampleItem = {
  id: "sample-1",
  name: "示例条目",
  description: "示例说明",
  category: "核心",
  tags: ["a", "b"],
};

test("sandbox 透出真实错误堆栈、支持 StructuredView 与通用上下文", async () => {
  const store = new CoreStore(":memory:");
  const item = sampleItem;

  const badPlugin: any = {
    apiVersion: 2, kind: "extension", trial: false, id: "team.err", version: "1.0.0",
    name: "Err", publisher: "T", description: "E",
    contributions: [{ id: "c1", slot: "item.detail", type: "panel", title: "C1" }],
    source: "function activate() { throw new Error('exact-quickjs-failure'); }",
  };
  await assert.rejects(
    () => runContributionWithEffects(badPlugin, badPlugin.contributions[0], { item, plugins: store.plugins }),
    /exact-quickjs-failure/,
  );

  const viewPlugin: any = {
    ...badPlugin,
    id: "team.view",
    contributions: [
      { id: "c1", slot: "item.detail", type: "panel", title: "C1" },
      { id: "g1", slot: "workspace.overview", type: "panel", title: "G1" },
    ],
    source: [
      "function activate(ctx) {",
      "  if (ctx.slot === 'workspace.overview') {",
      "    return { kind: 'structured', blocks: [{ kind: 'badge', text: 'ITEMS:' + ctx.workspace.items.length, tone: 'ok' }] };",
      "  }",
      "  return { kind: 'structured', blocks: [",
      "    { kind: 'metric', label: '标签数', value: ctx.item.tags.length },",
      "    { kind: 'markdown', content: ctx.item.name }",
      "  ] };",
      "}",
    ].join("\n"),
  };
  const instanceRes = await runContributionWithEffects(viewPlugin, viewPlugin.contributions[0], { item, plugins: store.plugins });
  assert.equal((instanceRes.output as any).kind, "structured");
  assert.equal((instanceRes.output as any).blocks[0].value, item.tags.length);

  const globalRes = await runContributionWithEffects(viewPlugin, viewPlugin.contributions[1], {
    plugins: store.plugins,
    listItems: () => [sampleItem],
  });
  assert.equal((globalRes.output as any).blocks[0].text, "ITEMS:1");
});

test("host 运行时严格执行权限授予/撤销、隔离 KV 与 workbench.write 动作", async () => {
  const store = new CoreStore(":memory:");
  const item = sampleItem;
  const plugin: any = {
    apiVersion: 2, kind: "extension", trial: false, id: "team.host", version: "1.0.0",
    name: "Host", publisher: "T", description: "H", runtime: "host",
    permissions: [{ kind: "workbench.write", reason: "触发通知与导航" }],
    settings: [{ id: "prefix", label: "前缀", type: "string", defaultValue: "AUTO:" }],
    contributions: [{ id: "act", slot: "item.actions", type: "panel", title: "执行动作" }],
    source: [
      "const fs = require('node:fs');",
      "exports.activate = async function(ctx, api) {",
      "  try { fs.readFileSync('/etc/hosts'); return 'FS_LEAK'; } catch {}",
      "  await api.storage.set('seen', ctx.settings.prefix + ctx.item.name);",
      "  await api.workbench.notify('完成:' + ctx.item.name);",
      "  return { kind: 'structured', blocks: [{ kind: 'badge', text: await api.storage.get('seen'), tone: 'ok' }] };",
      "};",
    ].join("\n"),
  };

  await assert.rejects(() => runContributionWithEffects(plugin, plugin.contributions[0], { item, plugins: store.plugins }), /权限/);
  store.plugins.grantPermissions("team.host", ["workbench.write"]);
  const okRes = await runContributionWithEffects(plugin, plugin.contributions[0], { item, plugins: store.plugins });
  assert.equal((okRes.output as any).blocks[0].text, "AUTO:" + item.name);
  assert.deepEqual(okRes.effects.notifications, ["完成:" + item.name]);
  assert.equal(store.plugins.storageGet("team.other", "seen"), null);

  store.plugins.revokePermission("team.host", "workbench.write");
  await assert.rejects(() => runContributionWithEffects(plugin, plugin.contributions[0], { item, plugins: store.plugins }), /权限/);
});

test("Dev Mount 支持独立目录挂载、重载与卸载，且不覆盖市场安装记录", async t => {
  const devDir = await mkdtemp(path.join(os.tmpdir(), "wb-dev-mount-"));
  t.after(() => rm(devDir, { recursive: true, force: true }));
  await mkdir(path.join(devDir, "src"), { recursive: true });
  await writeFile(path.join(devDir, "manifest.json"), JSON.stringify({
    apiVersion: 2, engines: { workbench: ">=0.1.0 <0.2.0" }, kind: "extension", trial: false,
    id: "team.dev", version: "1.0.0", name: "DevPlugin", publisher: "Team", description: "Dev",
    contributions: [{ id: "p1", slot: "item.detail", type: "panel", title: "Dev" }],
  }));
  await writeFile(path.join(devDir, "src/activate.ts"), "export function activate() { return 'v1'; }");

  const store = new CoreStore(":memory:", "0.1.0");
  store.plugins.import({
    apiVersion: 2, engines: { workbench: ">=0.1.0 <0.2.0" }, kind: "extension", trial: false,
    id: "team.dev", version: "0.9.0", name: "MarketPlugin", publisher: "Team", description: "Market",
    contributions: [{ id: "p1", slot: "item.detail", type: "panel", title: "M" }],
    source: "function activate() { return 'market-0.9'; }",
  });
  await store.plugins.change("team.dev", "install");

  await store.plugins.mountDevPlugin(devDir);
  let row = store.plugins.list().find(p => p.manifest.id === "team.dev")!;
  assert.ok(row.devMounted);
  assert.equal(row.installed!.version, "1.0.0");

  await writeFile(path.join(devDir, "src/activate.ts"), "export function activate() { return 'v2'; }");
  await store.plugins.reloadDevPlugin("team.dev");
  row = store.plugins.list().find(p => p.manifest.id === "team.dev")!;
  assert.match((row.installed as any).source, /v2/);

  store.plugins.unmountDevPlugin("team.dev");
  row = store.plugins.list().find(p => p.manifest.id === "team.dev")!;
  assert.equal(row.devMounted, undefined);
  assert.equal(row.installed!.version, "0.9.0");
});
