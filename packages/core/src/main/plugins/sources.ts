import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { MarketSourceEntry } from "../../shared/model";
import { tMain } from "../i18n";
import { checkURL } from "./download";

export interface ActiveMarketOrigin {
  id: string;
  origin: string;
  baseUrl: string;
}

export interface MarketSourceDefaults {
  defaultUrl?: string;
  defaultName?: string;
}

function normalizeMarketUrl(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim() || raw.length > 2048) {
    throw new Error(tMain("main.plugins.invalidSourceUrl"));
  }
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    throw new Error(tMain("main.plugins.invalidSourceUrl"));
  }
  checkURL(parsed);
  if (parsed.pathname.endsWith("/index.json")) {
    parsed.pathname = parsed.pathname.slice(0, -"index.json".length);
  }
  parsed.search = "";
  parsed.hash = "";
  return parsed.href.replace(/\/?$/, "/");
}

function toOriginKey(baseUrl: string): string {
  return new URL("index.json", baseUrl).href;
}

/** Manages persisted built-in and custom third-party plugin market sources. */
export class MarketSourceStore {
  private defaultUrl: string;

  constructor(private db: DatabaseSync, defaults: MarketSourceDefaults = {}) {
    db.exec(
      "CREATE TABLE IF NOT EXISTS market_sources(" +
        "id TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL UNIQUE, " +
        "enabled INTEGER NOT NULL, builtin INTEGER NOT NULL, added_at TEXT NOT NULL)",
    );
    this.defaultUrl = defaults.defaultUrl?.trim() ? normalizeMarketUrl(defaults.defaultUrl) : "";
    if (this.defaultUrl) {
      const existing = db.prepare("SELECT id FROM market_sources WHERE id='official'").get();
      if (existing) {
        db.prepare("UPDATE market_sources SET url=?, builtin=1 WHERE id='official'").run(this.defaultUrl);
      } else {
        db.prepare(
          "INSERT OR IGNORE INTO market_sources(id, name, url, enabled, builtin, added_at) VALUES('official', ?, ?, 1, 1, ?)",
        ).run(defaults.defaultName?.trim() || "官方市场", this.defaultUrl, new Date().toISOString());
      }
    }
  }

  officialOrigin(): string | undefined {
    const env = process.env.WORKBENCH_MARKET_URL?.trim();
    const base = env ? normalizeMarketUrl(env) : this.defaultUrl;
    return base ? toOriginKey(base) : undefined;
  }

  list(): MarketSourceEntry[] {
    return this.db
      .prepare("SELECT id, name, url, enabled, builtin, added_at FROM market_sources ORDER BY builtin DESC, rowid ASC")
      .all()
      .map((row) => ({
        id: String(row.id),
        name: String(row.name),
        url: String(row.url),
        enabled: !!row.enabled,
        builtin: !!row.builtin,
        addedAt: String(row.added_at),
      }));
  }

  activeOrigins(): ActiveMarketOrigin[] {
    const envUrl = process.env.WORKBENCH_MARKET_URL?.trim();
    const envId = process.env.WORKBENCH_DEV_MARKET_ID?.trim();
    const rows = this.list().filter((item) => item.enabled);
    const active: ActiveMarketOrigin[] = rows.map((row) => {
      const useEnv = row.id === "official" && !!envUrl;
      const baseUrl = useEnv ? normalizeMarketUrl(envUrl) : row.url;
      return {
        id: row.id,
        origin: row.id === "official" && envId ? envId : toOriginKey(baseUrl),
        baseUrl,
      };
    });
    if (envUrl && !rows.some((row) => row.id === "official")) {
      const baseUrl = normalizeMarketUrl(envUrl);
      const origin = envId || toOriginKey(baseUrl);
      if (!active.some((item) => item.origin === origin)) {
        active.unshift({ id: "env", origin, baseUrl });
      }
    }
    if (active.length === 0 && !this.list().length) {
      const fallback = "http://127.0.0.1:4179/";
      active.push({ id: "fallback", origin: envId || toOriginKey(fallback), baseUrl: fallback });
    }
    return active;
  }

  add(input: { name?: unknown; url: unknown }): MarketSourceEntry[] {
    const url = normalizeMarketUrl(input.url);
    const dup = this.db.prepare("SELECT id FROM market_sources WHERE url=?").get(url);
    if (dup) throw new Error(tMain("main.plugins.duplicateSourceUrl"));
    const rawName = typeof input.name === "string" ? input.name.trim() : "";
    const hostName = new URL(url).host;
    const name = (rawName || hostName).slice(0, 60);
    const id = "src-" + randomUUID().slice(0, 8);
    this.db
      .prepare("INSERT INTO market_sources(id, name, url, enabled, builtin, added_at) VALUES(?, ?, ?, 1, 0, ?)")
      .run(id, name, url, new Date().toISOString());
    return this.list();
  }

  toggle(id: string, enabled: boolean): MarketSourceEntry[] {
    const row = this.db.prepare("SELECT id FROM market_sources WHERE id=?").get(id);
    if (!row) throw new Error(tMain("main.plugins.notFound"));
    this.db.prepare("UPDATE market_sources SET enabled=? WHERE id=?").run(enabled ? 1 : 0, id);
    return this.list();
  }

  remove(id: string): MarketSourceEntry[] {
    const row = this.db.prepare("SELECT builtin, url FROM market_sources WHERE id=?").get(id);
    if (!row) throw new Error(tMain("main.plugins.notFound"));
    if (row.builtin) throw new Error(tMain("main.plugins.builtinImmutable"));
    const origin = toOriginKey(String(row.url));
    this.db.prepare("DELETE FROM market_sources WHERE id=?").run(id);
    this.db.prepare("DELETE FROM market_cache WHERE origin=?").run(origin);
    return this.list();
  }
}
