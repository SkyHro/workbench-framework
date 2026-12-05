#!/usr/bin/env node
import { Command } from "commander";
import { readFile } from "node:fs/promises";
import { bundleEntry } from "./bundle.js";
import { loadMarketToken, resolveMarketEndpoint } from "./credentials.js";
import { MAX_PACKAGE_BYTES, validateExtensionHeader, validatePlugin } from "./index.js";

async function publish(
  filename: string,
  address = process.env.WORKBENCH_MARKET_URL,
  opts: { entry?: string } = {},
) {
  if (!address) throw new Error("请提供市场地址或设置 WORKBENCH_MARKET_URL");
  const token = loadMarketToken(address);
  if (!token) {
    throw new Error("未找到发布凭据：请先运行 workbench-register <namespace> <publisher> <market-url>，或设置 WORKBENCH_PUBLISH_TOKEN");
  }
  const url = resolveMarketEndpoint(address, "publish");
  let bytes: Buffer;
  if (opts.entry) {
    const manifest = JSON.parse(await readFile(filename, "utf8"));
    const header = validateExtensionHeader(manifest);
    const source = bundleEntry(opts.entry, header.runtime ?? "sandbox");
    const plugin = validatePlugin({ ...manifest, source });
    bytes = Buffer.from(JSON.stringify(plugin));
  } else {
    bytes = await readFile(filename);
  }
  if (bytes.length > MAX_PACKAGE_BYTES) throw new Error("插件包超过 2 MiB");
  const response = await fetch(url, {
    method: "POST",
    headers: { authorization: "Bearer " + token, "content-type": "application/json" },
    body: bytes as unknown as BodyInit,
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("发布失败 HTTP " + response.status + " " + (await response.text()).slice(0, 300));
  const result = (await response.json()) as { id: string; version: string };
  console.log("已上架", result.id, result.version);
}

new Command("workbench-publish")
  .description("发布插件包（或传入 manifest.json + -e 源码直接打包并上架）")
  .argument("<package-or-manifest.json>", "已打包插件文件，或配合 -e 使用的 manifest.json")
  .argument("[market-url]", "市场地址，默认读取 WORKBENCH_MARKET_URL")
  .option("-e, --entry <entry>", "入口源码（.ts / .js），传入后直接打包并发布")
  .action(publish)
  .parseAsync()
  .catch((error) => { console.error(error.message); process.exitCode = 1; });
