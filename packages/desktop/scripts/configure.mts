import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
// Embed the distributor's public registry address in the desktop artifact.
const value = process.env.WORKBENCH_RELEASE_MARKET_URL ?? require("../src/main/market-source.json").url;
let url = null;
if (value) {
  const address = new URL(value);
  if (address.protocol !== "https:" || address.username || address.password || address.hash || address.search)
    throw new Error("发行市场需使用不含凭据、查询或片段的 HTTPS 目录地址");
  url = address.href.replace(/\/?$/, "/");
}
writeFileSync(path.join(import.meta.dirname, "../dist/main/market-source.json"), JSON.stringify({ url }) + "\n");
