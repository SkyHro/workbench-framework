import { comparePluginVersions } from "@workbench/plugin-contract/version";
import { DatabaseSync } from "node:sqlite";
import { supportsWorkbench } from "@workbench/plugin-sdk";
import { type Entry, type Manifest } from "@workbench/plugin-contract";
import releaseMarket from "../market-source.json";
import catalog from "@workbench/plugin-contract/catalog.json";

export const market = catalog as Entry[];

export function catalogEntries(db: DatabaseSync, origin: string, clientVersion: string): Entry[] {
  const row = db.prepare("SELECT entries FROM market_cache WHERE origin=?").get(origin);
  if (!row) return market;
  const remote: Entry[] = JSON.parse(String(row.entries));
  const releaseOrigin = releaseMarket.url && new URL("index.json", releaseMarket.url).href;
  const installed = new Map(db.prepare(
    "SELECT o.id,o.origin,p.manifest FROM installed_origins o JOIN installed_plugins p ON p.id=o.id",
  ).all().map(r => [r.id, r]));
  const candidates = remote.filter(p => {
    const prior = installed.get(p.id);
    const official = market.find(entry => entry.id === p.id);
    if (official) {
      if (official.version === p.version) return official.sha256 === p.sha256;
      return origin === releaseOrigin && p.publisher === official.publisher && p.kind === official.kind;
    }
    if (!prior) return true;
    const manifest: Manifest = JSON.parse(String(prior.manifest));
    return prior.origin === origin && manifest.publisher === p.publisher && manifest.kind === p.kind;
  });
  const selected = new Map<string, Entry>();
  for (const entry of candidates) {
    const other = selected.get(entry.id);
    const fits = supportsWorkbench(clientVersion, entry.engines);
    const otherFits = other && supportsWorkbench(clientVersion, other.engines);
    if (!other || (fits && !otherFits) || (fits === otherFits &&
      comparePluginVersions(entry.version, other.version) > 0)) selected.set(entry.id, entry);
  }
  return [...selected.values()];
}
