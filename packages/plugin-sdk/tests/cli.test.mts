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

test("打包和发布命令均可离线查看参数帮助", async () => {
  for (const command of ["pack", "publish"]) {
    const entry = path.resolve(import.meta.dirname, "../dist", command + ".js");
    const { stdout } = await run(process.execPath, [entry, "--help"]);
    assert.ok(stdout.includes("workbench-" + command));
  }
});
