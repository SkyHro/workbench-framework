import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { validatePlugin } from "@skyhro/workbench-plugin-sdk";

const run = promisify(execFile);
const cli = (name: string) => path.resolve(import.meta.dirname, "../dist", name + ".js");

test("作者可打包插件并向指定市场发布原始包", async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "workbench-sdk-cli-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const manifest = { apiVersion: 2, kind: "extension", trial: false, id: "sample.info", version: "1.0.0",
    name: "Sample", publisher: "Sample", description: "Fixture", contributions: [
      { id: "summary", type: "panel", slot: "item.detail", title: "Summary" },
    ] };
  const source = "function activate() {return 'ok'}";
  await writeFile(path.join(dir, "manifest.json"), JSON.stringify(manifest));
  await writeFile(path.join(dir, "entry.js"), source);
  await run(process.execPath, [cli("pack"), "manifest.json", "entry.js", "out.json"], {cwd: dir});
  const bytes = await readFile(path.join(dir, "out.json"), "utf8");
  assert.deepEqual(JSON.parse(bytes), validatePlugin({...manifest, source}));
  const received: string[] = [];
  const server = createServer(async (req, res) => {
    for await (const chunk of req) received.push(chunk.toString());
    res.writeHead(req.url === "/publish" && req.headers.authorization === "Bearer fixture" ? 201 : 400);
    res.end(JSON.stringify({id: manifest.id, version: manifest.version}));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  const address = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  await run(process.execPath, [cli("publish"), "out.json"], {
    cwd: dir, env: {...process.env, WORKBENCH_PUBLISH_TOKEN: "fixture", WORKBENCH_MARKET_URL: address},
  });
  assert.equal(received.join(""), bytes);
});

test("workbench-register 自助申请并保存凭据，workbench-publish 支持一键源码打包发布", async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "workbench-sdk-reg-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const credFile = path.join(dir, "creds.json");
  const manifest = {
    apiVersion: 2, engines: { workbench: "^0.1.0" }, kind: "extension", trial: false,
    id: "alice.quick", version: "1.0.0", name: "Quick", publisher: "Alice", description: "One step",
    contributions: [{ id: "summary", type: "panel", slot: "item.detail", title: "Summary" }],
  };
  await writeFile(path.join(dir, "manifest.json"), JSON.stringify(manifest));
  await writeFile(path.join(dir, "entry.ts"), "export function activate() { return 'ok'; }");

  let publishedBody = "";
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk.toString();
    if (req.url === "/publishers/apply" && req.method === "POST") {
      const body = JSON.parse(raw);
      assert.equal(body.namespace, "alice");
      assert.equal(body.publisher, "Alice");
      res.writeHead(201, { "content-type": "application/json" });
      res.end(JSON.stringify({ namespace: "alice", publisher: "Alice", token: "self-issued-tok" }));
      return;
    }
    if (req.url === "/publish" && req.headers.authorization === "Bearer self-issued-tok") {
      publishedBody = raw;
      res.writeHead(201, { "content-type": "application/json" });
      res.end(JSON.stringify({ id: manifest.id, version: manifest.version }));
      return;
    }
    res.writeHead(400).end("bad");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  const address = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  const env = { ...process.env, WORKBENCH_CREDENTIALS_FILE: credFile, WORKBENCH_PUBLISH_TOKEN: "" };

  await run(process.execPath, [cli("register"), "alice", "Alice", address], { cwd: dir, env });
  const saved = JSON.parse(await readFile(credFile, "utf8"));
  assert.equal(saved[address + "/"].token, "self-issued-tok");

  await run(process.execPath, [cli("publish"), "manifest.json", address, "-e", "entry.ts"], { cwd: dir, env });
  const parsed = JSON.parse(publishedBody);
  assert.equal(parsed.id, "alice.quick");
  assert.match(parsed.source, /activate/);
});

test("打包和发布命令均可离线查看参数帮助", async () => {
  for (const command of ["pack", "publish", "register"]) {
    const entry = path.resolve(import.meta.dirname, "../dist", command + ".js");
    const { stdout } = await run(process.execPath, [entry, "--help"]);
    assert.ok(stdout.includes("workbench-" + command));
  }
});
