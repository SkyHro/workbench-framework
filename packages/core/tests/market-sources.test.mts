import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { serve } from "@skyhro/workbench-market/server";

const require = createRequire(import.meta.url);
const { PluginRegistry } = require("../dist/cjs/main/plugins") as typeof import("../src/main/plugins");
const customTheme = require("../../plugin-sdk/examples/theme.plugin.json");

test("支持多市场源添加、停用/启用、去重及从对应来源按需下载安装", async (t) => {
  const token = randomBytes(32).toString("hex");
  const tokenSha256 = createHash("sha256").update(token).digest("hex");
  const marketA = await serve(0, undefined, { seed: [] });
  const marketB = await serve(0, undefined, {
    seed: [],
    publishers: [{ namespace: "community", publisher: "Community", tokenSha256 }],
  });
  t.after(() => {
    marketA.server.close();
    marketB.server.close();
  });

  const extraPlugin = {
    ...customTheme,
    id: "community.ocean",
    name: "Ocean Theme",
    publisher: "Community",
    engines: { workbench: "^0.1.0" },
  };
  const res = await fetch(marketB.url + "publish", {
    method: "POST",
    headers: { authorization: "Bearer " + token },
    body: JSON.stringify(extraPlugin),
  });
  assert.equal(res.status, 201);

  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const registry = new PluginRegistry(db, "0.1.0", {
    defaultUrl: marketA.url.replace("127.0.0.1", "localhost"),
    defaultName: "内置源",
  });

  assert.throws(() => registry.addMarketSource({ url: "http://example.com/" }), /HTTPS/);
  assert.throws(() => registry.removeMarketSource("official"), /移除/);

  const sources = registry.addMarketSource({ name: "社区市场", url: marketB.url });
  assert.equal(sources.length, 2);
  assert.throws(() => registry.addMarketSource({ url: marketB.url }), /已存在/);

  const rows = await registry.refreshMarket();
  assert.equal(rows.some((r) => r.manifest.id === "community.ocean"), true);

  await registry.change("community.ocean", "install");
  assert.equal(registry.list().find((r) => r.manifest.id === "community.ocean")?.installed?.name, "Ocean Theme");

  const customSource = sources.find((s) => !s.builtin)!;
  registry.toggleMarketSource(customSource.id, false);
  const afterToggle = await registry.refreshMarket();
  assert.equal(afterToggle.find((r) => r.manifest.id === "community.ocean")?.available, false);

  registry.removeMarketSource(customSource.id);
  assert.equal(registry.listMarketSources().length, 1);
});
