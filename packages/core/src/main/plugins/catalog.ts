import { comparePluginVersions } from "@skyhro/workbench-plugin-contract/version";
import { DatabaseSync } from "node:sqlite";
import { supportsWorkbench } from "@skyhro/workbench-plugin-sdk";
import { type Entry, type Manifest } from "@skyhro/workbench-plugin-contract";
import catalog from "@skyhro/workbench-plugin-contract/catalog.json";
import type { ActiveMarketOrigin } from "./sources";

export const market = catalog as Entry[];

export interface CatalogRecord {
  entry: Entry;
  origin: string;
  baseUrl: string;
}

export function catalogEntries(
  db: DatabaseSync,
  origins: ActiveMarketOrigin[],
  clientVersion: string,
  officialOrigin?: string,
): CatalogRecord[] {
  const cachedRows: Array<{ origin: string; baseUrl: string; entries: Entry[] }> = [];
  for (const item of origins) {
    const row = db.prepare("SELECT entries FROM market_cache WHERE origin=?").get(item.origin);
    if (row) cachedRows.push({ origin: item.origin, baseUrl: item.baseUrl, entries: JSON.parse(String(row.entries)) });
  }
  if (cachedRows.length === 0) {
    const fallback = origins[0] ?? { origin: officialOrigin ?? "http://127.0.0.1:4179/index.json", baseUrl: "http://127.0.0.1:4179/" };
    return market.map((entry) => ({ entry, origin: fallback.origin, baseUrl: fallback.baseUrl }));
  }
  const installed = new Map(
    db.prepare("SELECT o.id, o.origin, p.manifest FROM installed_origins o JOIN installed_plugins p ON p.id=o.id").all().map((r) => [r.id, r]),
  );
  const selected = new Map<string, CatalogRecord>();
  for (const source of cachedRows) {
    for (const p of source.entries) {
      const prior = installed.get(p.id);
      const official = market.find((entry) => entry.id === p.id);
      let allowed = true;
      if (official) {
        allowed = official.version === p.version
          ? official.sha256 === p.sha256
          : source.origin === officialOrigin && p.publisher === official.publisher && p.kind === official.kind;
      } else if (prior) {
        const manifest: Manifest = JSON.parse(String(prior.manifest));
        allowed = prior.origin === source.origin && manifest.publisher === p.publisher && manifest.kind === p.kind;
      }
      if (!allowed) continue;
      const prev = selected.get(p.id);
      const fits = supportsWorkbench(clientVersion, p.engines);
      const prevFits = prev && supportsWorkbench(clientVersion, prev.entry.engines);
      if (!prev || (fits && !prevFits) || (fits === prevFits && comparePluginVersions(p.version, prev.entry.version) > 0)) {
        selected.set(p.id, { entry: p, origin: source.origin, baseUrl: source.baseUrl });
      }
    }
  }
  return [...selected.values()];
}
