import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { serve } from "@skyhro/workbench-market/server";

const require = createRequire(import.meta.url);
const { createWorkbenchWebServer } = require("../dist/cjs/main/web-index.js") as typeof import("../src/main/web-index");

test("createWorkbenchWebServer 提供静态 UI、Core/App HTTP RPC 与 SSE 推送", async (t) => {
  const uiDir = await mkdtemp(path.join(os.tmpdir(), "wb-web-ui-"));
  await writeFile(path.join(uiDir, "index.html"), "<!doctype html><html><body>workbench-web</body></html>");
  const market = await serve(0, undefined, { seed: [] });
  t.after(async () => {
    market.server.close();
    await rm(uiDir, { recursive: true, force: true });
  });

  let notifyFn: ((channel: string, payload?: unknown) => void) | null = null;
  const web = await createWorkbenchWebServer({
    uiDir,
    port: 0,
    registerHandlers: (ctx) => {
      notifyFn = ctx.notifyApp;
      ctx.handleApp("ping", (name: string) => ({ pong: name }));
    },
  });
  t.after(() => web.close());

  const html = await (await fetch(web.url)).text();
  assert.match(html, /workbench-web/);

  const rpc = async (endpoint: string, args: unknown[] = []) => {
    const res = await fetch(web.url + endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ args }),
    });
    return (await res.json()) as { ok: boolean; result?: any; error?: string };
  };

  const appRes = await rpc("api/app/ping", ["web"]);
  assert.equal(appRes.ok, true);
  assert.deepEqual(appRes.result, { pong: "web" });

  const sourcesRes = await rpc("api/core/addMarketSource", [{ name: "测试源", url: market.url }]);
  assert.equal(sourcesRes.ok, true);
  assert.equal(sourcesRes.result.length, 1);

  const pluginsRes = await rpc("api/core/plugins");
  assert.equal(pluginsRes.ok, true);
  assert.ok(Array.isArray(pluginsRes.result));

  const extRes = await rpc("api/core/openExternalUrl", ["https://example.com"]);
  assert.equal(extRes.ok, true);
  assert.equal(extRes.result.openUrl, "https://example.com/");

  const controller = new AbortController();
  const sseRes = await fetch(web.url + "api/events", { signal: controller.signal });
  assert.equal(sseRes.status, 200);
  const reader = sseRes.body!.getReader();
  const firstChunk = await reader.read();
  assert.match(Buffer.from(firstChunk.value ?? []).toString("utf8"), /: ok/);
  notifyFn!("workspaceChanged", { count: 3 });
  const eventChunk = await reader.read();
  assert.match(Buffer.from(eventChunk.value ?? []).toString("utf8"), /app:workspaceChanged/);
  controller.abort();
});
