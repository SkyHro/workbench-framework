#!/usr/bin/env node
import { Command } from "commander";
import { readFile } from "node:fs/promises";
import { MAX_PACKAGE_BYTES } from "./index.js";

async function publish(filename: string, address = process.env.WORKBENCH_MARKET_URL) {
  const token = process.env.WORKBENCH_PUBLISH_TOKEN;
  if (!address || !token) throw new Error("用法：workbench-publish 插件包.json 市场地址，需要 WORKBENCH_PUBLISH_TOKEN");
  const url = new URL("publish", address.replace(/\/?$/, "/"));
  if (url.username || url.password || !(url.protocol === "https:" ||
      (url.protocol === "http:" && ["127.0.0.1", "[::1]", "localhost"].includes(url.hostname)))) {
    throw new Error("发布地址需要 HTTPS 或本机 HTTP");
  }
  const bytes = await readFile(filename);
  if (bytes.length > MAX_PACKAGE_BYTES) throw new Error("插件包超过 2 MiB");
  const response = await fetch(url, {
    method: "POST",
    headers: { authorization: "Bearer " + token, "content-type": "application/json" },
    body: bytes,
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("发布失败 HTTP " + response.status + " " + (await response.text()).slice(0, 300));
  const result = await response.json();
  console.log("已上架", result.id, result.version);
}

new Command("workbench-publish")
  .description("使用 WORKBENCH_PUBLISH_TOKEN 将插件包发布到市场")
  .argument("<package.json>", "已打包的插件文件")
  .argument("[market-url]", "市场地址，默认读取 WORKBENCH_MARKET_URL")
  .action(publish)
  .parseAsync()
  .catch((error) => { console.error(error.message); process.exitCode = 1; });
