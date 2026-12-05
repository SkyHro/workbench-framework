import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";

const require = createRequire(import.meta.url);
const { PluginRegistry } = require("@skyhro/workbench-core/main") as typeof import("@skyhro/workbench-core/main");
const pkg = require("../package.json") as { version: string };
const source = require("../dist/main/market-source.json") as typeof import("../src/main/market-source.json");

async function verify() {
  let localMarket: { server: { close: () => void }; url: string } | null = null;
  if (!source.url) {
    const { serve, sharedOptions } = await import("@skyhro/workbench-market/server");
    localMarket = await serve(0, undefined, sharedOptions());
    process.env.WORKBENCH_MARKET_URL = localMarket.url;
  } else {
    if (new URL(source.url).protocol !== "https:") throw new Error("发行市场需使用 HTTPS 地址");
    delete process.env.WORKBENCH_MARKET_URL;
  }
  delete process.env.WORKBENCH_DEV_MARKET_ID;
  const db = new DatabaseSync(":memory:");
  try {
    const registry = new PluginRegistry(db, pkg.version, { defaultUrl: source.url || undefined });
    const rows = await registry.refreshMarket();
    const compatible = rows.filter((row) => row.available && row.compatible);
    if (!compatible.length) throw new Error("市场没有适用于本客户端的插件");
    for (const row of compatible) {
      await registry.change(row.manifest.id, "install");
      console.log("已验证", row.manifest.id, row.manifest.version);
    }
    console.log("发行市场验收通过", source.url || localMarket?.url);
  } finally {
    db.close();
    localMarket?.server.close();
  }
}
verify().catch((e) => { console.error(e.message); process.exitCode = 1; });
