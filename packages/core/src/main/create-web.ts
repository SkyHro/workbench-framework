import * as fs from "node:fs/promises";
import * as http from "node:http";
import * as path from "node:path";
import { captureCoreHandlerError, initExtraMessages, wireCoreAndAppHandlers, type WorkbenchBaseOptions } from "./core-setup";
import { CoreStore } from "./store";

export interface WorkbenchWebOptions extends WorkbenchBaseOptions {
  uiDir: string;
  dbPath?: string;
  clientVersion?: string;
  host?: string;
  port?: number;
}

export interface WorkbenchWebInstance {
  server: http.Server;
  url: string;
  core: CoreStore;
  close: () => Promise<void>;
}

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
};

const MAX_RPC_BYTES = 4 * 1024 * 1024;

async function readJsonBody(req: http.IncomingMessage): Promise<{ args?: unknown[] }> {
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    bytes += buf.length;
    if (bytes > MAX_RPC_BYTES) throw new Error("请求体超过大小限制");
    chunks.push(buf);
  }
  if (!bytes) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as { args?: unknown[] };
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

/** Starts a standalone Node HTTP + SSE backend serving both @skyhro/workbench-core RPCs and built UI assets. */
export async function createWorkbenchWebServer(options: WorkbenchWebOptions): Promise<WorkbenchWebInstance> {
  initExtraMessages(options.extraMessages);

  const uiRoot = path.resolve(options.uiDir);
  const core = new CoreStore(options.dbPath ?? ":memory:", options.clientVersion ?? "0.1.0", {
    market: { defaultUrl: options.defaultMarketUrl, defaultName: options.defaultMarketName },
    migrations: options.migrations,
  });

  const coreHandlers = new Map<string, (...args: any[]) => unknown>();
  const appHandlers = new Map<string, (...args: any[]) => unknown>();
  const sseClients = new Set<http.ServerResponse>();

  const broadcast = (event: string, payload?: unknown) => {
    const frame = `data: ${JSON.stringify({ event, payload })}\n\n`;
    for (const res of sseClients) res.write(frame);
  };

  wireCoreAndAppHandlers(
    core,
    options,
    (name, fn) => { coreHandlers.set(name, fn); },
    (channel, fn) => { appHandlers.set(channel, fn); },
    () => broadcast("desk:supportChanged"),
    (channel, payload) => broadcast("app:" + channel, payload),
  );

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
    const pathname = reqUrl.pathname;

    if (req.method === "GET" && pathname === "/api/events") {
      res.writeHead(200, {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache",
        connection: "keep-alive",
      });
      res.write(": ok\n\n");
      sseClients.add(res);
      req.on("close", () => sseClients.delete(res));
      return;
    }

    if (req.method === "POST" && (pathname.startsWith("/api/core/") || pathname.startsWith("/api/app/"))) {
      const isCore = pathname.startsWith("/api/core/");
      const name = decodeURIComponent(pathname.slice(isCore ? "/api/core/".length : "/api/app/".length));
      const handler = (isCore ? coreHandlers : appHandlers).get(name);
      if (!handler) {
        sendJson(res, 404, { ok: false, error: `未找到处理程序: ${name}` });
        return;
      }
      try {
        const body = await readJsonBody(req);
        const args = Array.isArray(body.args) ? body.args : [];
        const result = await handler(...args);
        sendJson(res, 200, { ok: true, result });
      } catch (error) {
        captureCoreHandlerError(core, isCore ? "desk:" : "app:", name, error);
        sendJson(res, 400, { ok: false, error: error instanceof Error ? error.message : String(error) });
      }
      return;
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405).end();
      return;
    }

    const rawPath = pathname === "/" ? "/index.html" : decodeURIComponent(pathname);
    let candidate = path.resolve(uiRoot, "." + rawPath);
    if (!candidate.startsWith(uiRoot + path.sep) && candidate !== uiRoot) {
      res.writeHead(403).end();
      return;
    }
    try {
      const stat = await fs.stat(candidate);
      if (stat.isDirectory()) candidate = path.join(candidate, "index.html");
      const content = await fs.readFile(candidate);
      res.writeHead(200, { "content-type": MIME_TYPES[path.extname(candidate)] ?? "application/octet-stream" });
      res.end(req.method === "HEAD" ? undefined : content);
    } catch {
      try {
        const indexHtml = await fs.readFile(path.join(uiRoot, "index.html"));
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(req.method === "HEAD" ? undefined : indexHtml);
      } catch {
        res.writeHead(404).end("UI 尚未构建，请先运行 build");
      }
    }
  });

  const host = options.host ?? "127.0.0.1";
  const port = options.port ?? 4180;
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => resolve());
  });
  const addr = server.address();
  const actualPort = typeof addr === "object" && addr ? addr.port : port;
  const url = `http://${host === "0.0.0.0" ? "127.0.0.1" : host}:${actualPort}/`;

  return {
    server,
    url,
    core,
    close: async () => {
      for (const client of sseClients) client.end();
      sseClients.clear();
      await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
      core.close();
    },
  };
}
