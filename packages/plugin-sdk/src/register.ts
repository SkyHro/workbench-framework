#!/usr/bin/env node
import { Command } from "commander";
import { resolveMarketEndpoint, saveMarketCredential } from "./credentials.js";

async function registerPublisher(
  namespace: string,
  publisher: string,
  address = process.env.WORKBENCH_MARKET_URL,
  opts: { invite?: string; save?: boolean } = {},
) {
  if (!address) throw new Error("请提供市场地址或设置 WORKBENCH_MARKET_URL");
  const url = resolveMarketEndpoint(address, "publishers/apply");
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ namespace, publisher, ...(opts.invite ? { inviteCode: opts.invite } : {}) }),
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    throw new Error("申请凭据失败 HTTP " + res.status + " " + (await res.text()).slice(0, 300));
  }
  const result = (await res.json()) as { namespace: string; publisher: string; token: string };
  console.log("已签发发布凭据:", result.namespace, `(${result.publisher})`);
  if (opts.save !== false) {
    const savedAt = saveMarketCredential(address, result);
    console.log("已保存本机凭据到", savedAt, "（后续运行 workbench-publish 自动读取）");
  } else {
    console.log("Token:", result.token);
  }
}

new Command("workbench-register")
  .description("向插件市场自助申请发布命名空间与 Bearer 凭据，并自动保存至本机")
  .argument("<namespace>", "插件 ID 命名空间前缀（小写字母/数字/连字符）")
  .argument("<publisher>", "发布者显示名称")
  .argument("[market-url]", "市场地址，默认读取 WORKBENCH_MARKET_URL")
  .option("-i, --invite <code>", "市场邀请码（若市场开启了邀请码限制）")
  .option("--no-save", "仅打印凭据，不写入本机凭据文件")
  .action(registerPublisher)
  .parseAsync()
  .catch((error) => { console.error(error.message); process.exitCode = 1; });
