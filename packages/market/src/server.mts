import type { Publisher } from "./registry.mts";
import { MAX_PACKAGE_BYTES } from "@skyhro/workbench-plugin-sdk";
import Fastify from "fastify";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import catalog from "@skyhro/workbench-plugin-contract/catalog.json" with {type: "json"};
import { Registry, MarketError, readPublishers } from "./registry.mts";

async function serve(port = 0, directory = path.join(import.meta.dirname, "../assets/plugins"), options: { database?: string; publishers?: Publisher[]; seed?: {id: string}[]; inviteCode?: string } = {}) {
  const registry = new Registry(options.database || ":memory:", options.publishers || [], options.seed ?? catalog);
  const app = Fastify({ bodyLimit: MAX_PACKAGE_BYTES, exposeHeadRoutes: false });
  app.server.once("close", () => { if (registry.db.isOpen) registry.db.close(); });

  // Checksums and downloads use exactly the bytes supplied by the publisher.
  app.removeAllContentTypeParsers();
  app.addContentTypeParser("*", { parseAs: "buffer" }, (_request, body, done) => done(null, body));
  app.decorateRequest("publisher");
  app.addHook("onRequest", async (request, reply) => {
    if (request.raw.url?.includes("?")) return reply.callNotFound();
  });
  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).header("cache-control", "no-store").send({ error: "未找到资源" }));
  app.setErrorHandler((error: Error & { code?: string }, _request, reply) => {
    let status = 500, message = "市场服务暂时不可用";
    if (error instanceof MarketError) {
      status = error.status;
      message = error.message;
    } else if (error.code === "FST_ERR_CTP_BODY_TOO_LARGE") {
      status = 413;
      message = "插件包超过 2 MiB";
    } else if (error.code === "ENOENT") {
      return reply.callNotFound();
    }
    return reply.code(status).header("cache-control", "no-store").send({ error: message });
  });

  app.post<{ Body: Buffer }>("/publishers/apply", (request, reply) => {
    let payload: Record<string, unknown>;
    try { payload = JSON.parse((request.body ?? Buffer.alloc(0)).toString("utf8")); }
    catch { throw new MarketError(400, "申请内容需为合法 JSON"); }
    const created = registry.applyPublisher(payload, options.inviteCode);
    return reply.code(201).header("cache-control", "no-store").send(created);
  });
  app.post<{ Body: Buffer }>("/publish", {
    onRequest: async request => {
      request.setDecorator("publisher", registry.authenticate(request.headers.authorization));
      const len = Number(request.headers["content-length"]);
      if (Number.isFinite(len) && len > MAX_PACKAGE_BYTES && len <= MAX_PACKAGE_BYTES * 2) {
        for await (const _chunk of request.raw) { /* Drain oversized body so HTTP 413 returns cleanly. */ }
        throw new MarketError(413, "插件包超过 2 MiB");
      }
    },
  }, (request, reply) => {
    const author = request.getDecorator<Publisher>("publisher");
    const entry = registry.publish(author, request.body ?? Buffer.alloc(0));
    return reply.code(201).header("cache-control", "no-store").send(entry);
  });
  app.get("/announcements.json", async (_request, reply) => {
    const file = process.env.WORKBENCH_ANNOUNCEMENTS_FILE || path.join(import.meta.dirname, "../assets/announcements.json");
    return reply.header("cache-control", "no-cache").type("application/json").send(await fs.readFile(file));
  });
  app.get("/index.json", (_request, reply) =>
    reply.header("cache-control", "no-store").send(registry.list()));
  app.get("/*", async (request, reply) => {
    const filename = request.raw.url!.slice(1);
    const match = /^([a-z][a-z0-9.-]*)-(\d+\.\d+\.\d+)\.json$/.exec(filename);
    if (!match) return reply.callNotFound();
    const bytes = registry.bytes(match[1], match[2]) ?? await fs.readFile(path.join(directory, filename));
    return reply.type("application/json").send(Buffer.from(bytes));
  });

  try {
    const address = await app.listen({ port, host: "127.0.0.1" });
    return { server: app.server, url: address + "/" };
  } catch (error) {
    if (registry.db.isOpen) registry.db.close();
    throw error;
  }
}
function sharedOptions() {
  const local = path.join(import.meta.dirname, "../.market.sqlite");
  const legacy = path.resolve(import.meta.dirname, "../../../.market.sqlite");
  return {
    database: process.env.WORKBENCH_MARKET_DB || (!existsSync(local) && existsSync(legacy) ? legacy : local),
    publishers: readPublishers(process.env.WORKBENCH_PUBLISHERS_FILE),
  };
}
export { serve, sharedOptions };
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) serve(Number(process.env.PORT || 4179), undefined, sharedOptions())
  .then(({url}) => console.log("插件市场", url)).catch(e => { console.error(e.message); process.exitCode = 1; });
