import { createRequire } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { serve } from "@skyhro/workbench-market/server";

const require = createRequire(import.meta.url);
const { PluginRegistry } = require("../../packages/core/dist/cjs/main/plugins") as typeof import("../../packages/core/src/main/plugins");
const theme = { ...require("../../packages/plugin-sdk/examples/theme.plugin.json"), id: "studio.theme", publisher: "Studio", engines: { workbench: "^0.1.0" } };
const sketch = { ...require("../../packages/market/assets/plugins/workbench.sketch-1.1.0.json"), id: "studio.sketch", publisher: "Studio", engines: { workbench: "^0.1.0" } };

test("独立作者上架、只读发现、按需安装、发布冲突、更新及离线恢复", async t => {
  const temp = await mkdtemp(path.join(tmpdir(), "shared-market-"));
  const token = randomBytes(32).toString("hex");
  const options = {
    publishers: [{ namespace: "studio", publisher: "Studio", tokenSha256: createHash("sha256").update(token).digest("hex") }],
    database: path.join(temp, "registry.sqlite"),
  };
  const market = await serve(0, undefined, options);
  const previousURL = process.env.WORKBENCH_MARKET_URL;
  process.env.WORKBENCH_MARKET_URL = market.url;
  const db = new DatabaseSync(":memory:");
  const client = new PluginRegistry(db);
  const stop = (server: import("node:http").Server) => new Promise<void>((resolve, reject) => server.close(e => e ? reject(e) : resolve()));
  t.after(async () => {
    if (previousURL) process.env.WORKBENCH_MARKET_URL = previousURL;
    else delete process.env.WORKBENCH_MARKET_URL;
    if (market.server.listening) await stop(market.server);
    db.close();
    await rm(temp, { recursive: true, force: true });
  });
  function post(plugin: unknown, key = token) {
    return fetch(market.url + "publish", { method: "POST", headers: { authorization: "Bearer " + key }, body: JSON.stringify(plugin) });
  }
  assert.equal((await post({ ...theme, engines: undefined })).status, 400);
  assert.equal((await post({ ...theme, engines: { workbench: "not-a-range" } })).status, 400);
  assert.equal((await post(theme, "invalid")).status, 401);
  assert.equal((await post({ ...theme, id: "other.theme" })).status, 403);
  assert.equal((await post({ ...theme, publisher: "Other" })).status, 403);
  assert.equal((await post({ ...theme, kind: "unknown" })).status, 400);
  assert.equal((await post(theme)).status, 201);
  assert.equal((await post(theme)).status, 201);
  assert.equal((await post({ ...theme, name: "冲突" })).status, 409);
  assert.equal((await post(sketch)).status, 201);

  const requests: (string | undefined)[] = [];
  market.server.on("request", req => requests.push(req.url));
  const rows = await client.refreshMarket();
  assert.deepEqual(requests, ["/index.json"]);
  const item = rows.find(p => p.manifest.id === theme.id)!;
  assert.equal(item.installed, null);
  assert.equal(item.local, false);
  assert.equal("light" in item.manifest, false);
  await client.change(theme.id, "install");
  assert.equal(requests.at(-1), "/" + theme.id + "-" + theme.version + ".json");
  const version = "9.0.0";
  assert.equal((await post({ ...theme, version })).status, 201);
  await client.refreshMarket();
  assert.equal((client.list().find(p => p.manifest.id === theme.id)!.installed)!.version, theme.version);
  await client.change(theme.id, "install");
  const lookup = () => client.list().find(p => p.manifest.id === theme.id);
  assert.equal(lookup()!.installed!.version, version);
  await client.change(theme.id, "rollback");
  assert.equal(lookup()!.installed!.version, theme.version);

  const future = { ...theme, version: "10.0.0", engines: { workbench: ">=0.2.0 <1.0.0" } };
  assert.equal((await post(future)).status, 201);
  await client.refreshMarket();
  assert.equal(lookup()!.manifest.version, version);
  const upgraded = new PluginRegistry(db, "0.2.0");
  const newer = () => upgraded.list().find(row => row.manifest.id === theme.id);
  assert.equal(newer()!.manifest.version, future.version);
  assert.equal(newer()!.enabled, false);
  assert.equal(newer()!.installedCompatible, false);
  await assert.rejects(upgraded.change(theme.id, "enable"), /插件需要/);
  await upgraded.change(theme.id, "install");
  assert.equal(newer()!.enabled, true);
  await assert.rejects(upgraded.change(theme.id, "rollback"), /不兼容/);
  assert.equal(lookup()!.enabled, false);
  const breaking = new PluginRegistry(db, "1.0.0");
  const requestsBefore = requests.length;
  await assert.rejects(breaking.preview(theme.id), /插件需要/);
  await assert.rejects(breaking.change(theme.id, "install"), /插件需要/);
  assert.equal(requests.length, requestsBefore);
  assert.equal(breaking.list().find(row => row.manifest.id === theme.id)!.compatible, false);
  await stop(market.server);
  await assert.rejects(client.refreshMarket());
  assert.equal(new PluginRegistry(db).list().find(p => p.manifest.id === theme.id)!.manifest.version, version);
  const restarted = await serve(0, undefined, options);
  try {
    const index = await (await fetch(restarted.url + "index.json")).json();
    assert.deepEqual(index.plugins.filter((p: { id: string }) => p.id === theme.id).map((p: { version: string }) => p.version), [future.version]);
    assert.equal((await fetch(restarted.url + theme.id + "-" + theme.version + ".json")).status, 200);
  } finally { await stop(restarted.server); }
});

test("内置官方目录全量插件可从 @skyhro/workbench-market 拉取并按需校验安装", async (t) => {
  const builtin = await serve();
  const prevUrl = process.env.WORKBENCH_MARKET_URL;
  process.env.WORKBENCH_MARKET_URL = builtin.url;
  const db = new DatabaseSync(":memory:");
  t.after(async () => {
    if (prevUrl) process.env.WORKBENCH_MARKET_URL = prevUrl;
    else delete process.env.WORKBENCH_MARKET_URL;
    if (builtin.server.listening) await new Promise<void>((r, j) => builtin.server.close((e) => e ? j(e) : r()));
    db.close();
  });
  const registry = new PluginRegistry(db, "0.1.0");
  const rows = await registry.refreshMarket();
  const compatible = rows.filter((row) => row.available && row.compatible);
  assert.ok(compatible.length >= 3);
  for (const row of compatible) {
    await registry.change(row.manifest.id, "install");
  }
});
