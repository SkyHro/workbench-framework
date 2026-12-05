import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { createWorkbenchWebServer } from "@skyhro/workbench-core/web";
import { baseOptions } from "../dist/host/options.js";

const appRoot = path.resolve(import.meta.dirname, "..");

test("workbench-app-example 提供完整 Web UI 构建产物与业务 RPC 闭环", async (t) => {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), "wb-example-"));
  const server = await createWorkbenchWebServer({
    ...baseOptions,
    uiDir: path.join(appRoot, "dist/ui"),
    dbPath: path.join(dataDir, "example.sqlite"),
    port: 0,
  });
  t.after(async () => {
    await server.close();
    await rm(dataDir, { recursive: true, force: true });
  });

  const html = await (await fetch(server.url)).text();
  assert.match(html, /main\.js/);
  assert.equal((await fetch(server.url + "main.css")).status, 200);
  assert.equal((await fetch(server.url + "main.js")).status, 200);

  const rpc = async (endpoint: string, args: unknown[] = []) => {
    const res = await fetch(server.url + endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ args }),
    });
    return (await res.json()) as { ok: boolean; result: Array<{ id: number; title: string }> };
  };

  const initial = await rpc("api/app/notes:list");
  assert.equal(initial.ok, true);
  assert.equal(initial.result.length, 1);

  const added = await rpc("api/app/notes:add", ["第二条记事"]);
  assert.equal(added.ok, true);
  assert.equal(added.result.length, 2);

  const removed = await rpc("api/app/notes:remove", [added.result[0].id]);
  assert.equal(removed.ok, true);
  assert.equal(removed.result.length, 1);
});
