import { DatabaseSync } from "node:sqlite";
import { supportsWorkbench, legacyWorkbenchRange, type PermissionKind } from "@skyhro/workbench-plugin-sdk";
import {
  parsePackage, parseIndex, metadata, type Header, type LocalePack, type Theme, type Manifest,
} from "@skyhro/workbench-plugin-contract";
export type { Header, LocalePack, Theme, Manifest, Palette } from "@skyhro/workbench-plugin-contract";
import { comparePluginVersions } from "@skyhro/workbench-plugin-contract/version";
import type { MarketSourceEntry } from "../shared/model";
import type { Listing, PluginAction } from "./plugins/listing";
export type { Listing, PluginAction } from "./plugins/listing";
import { fetchPackage, download, setConfiguredMarketUrl } from "./plugins/download";
import { market, catalogEntries } from "./plugins/catalog";
import { MarketSourceStore, type MarketSourceDefaults } from "./plugins/sources";
import { PluginPermissions } from "./plugins/permissions";
import { PluginStorage, type SettingValues } from "./plugins/storage";
import { DevMounts } from "./plugins/dev-mount";
import { setMainPreviewLocale, syncMainInstalledLocale, tMain } from "./i18n";

function selectVariant(theme: Theme, name?: string): Theme {
  if (name === undefined) return theme;
  const v = theme.variants?.find((item) => item.name === name);
  if (!v) throw new Error(tMain("main.plugins.variantUnavailable"));
  return { ...theme, selected: v.name, light: v.light, dark: v.dark };
}

function selectLocale(pack: LocalePack, locale?: string): LocalePack {
  if (locale === undefined) return pack;
  const v = pack.locales.find((item) => item.locale === locale);
  if (!v) throw new Error(tMain("main.plugins.localeUnavailable"));
  return { ...pack, selected: v.locale };
}

export class PluginRegistry {
  readonly permissions: PluginPermissions;
  readonly storage: PluginStorage;
  readonly devMounts: DevMounts;
  readonly sources: MarketSourceStore;

  constructor(private db: DatabaseSync, private clientVersion: string = "0.1.0", marketDefaults?: MarketSourceDefaults) {
    db.exec("CREATE TABLE IF NOT EXISTS plugin_catalog(id TEXT PRIMARY KEY,manifest TEXT NOT NULL); CREATE TABLE IF NOT EXISTS installed_plugins(id TEXT PRIMARY KEY,kind TEXT NOT NULL,manifest TEXT NOT NULL,enabled INTEGER NOT NULL,previous TEXT)");
    db.exec("CREATE TABLE IF NOT EXISTS installed_origins(id TEXT PRIMARY KEY, origin TEXT NOT NULL)");
    db.exec("CREATE TABLE IF NOT EXISTS market_cache(origin TEXT PRIMARY KEY, entries TEXT NOT NULL)");
    if (marketDefaults?.defaultUrl) setConfiguredMarketUrl(marketDefaults.defaultUrl);
    this.permissions = new PluginPermissions(db);
    this.storage = new PluginStorage(db);
    this.devMounts = new DevMounts(db);
    this.sources = new MarketSourceStore(db, marketDefaults);
    this.syncActiveLocale();
  }

  private syncActiveLocale() {
    const active = this.list().find((item) => item.enabled && item.installed?.kind === "i18n.locale")?.installed;
    syncMainInstalledLocale(active?.kind === "i18n.locale" ? active : null);
  }

  async refreshMarket(): Promise<Listing[]> {
    const active = this.sources.activeOrigins();
    if (!active.length) return this.list();
    const settled = await Promise.allSettled(
      active.map(async (source) => {
        const bytes = await fetchPackage(new URL("index.json", source.baseUrl), 4 * 1024 * 1024);
        const entries = parseIndex(JSON.parse(bytes.toString("utf8")));
        this.db.prepare("INSERT OR REPLACE INTO market_cache VALUES(?,?)").run(source.origin, JSON.stringify(entries));
      }),
    );
    const firstErr = settled.find((item): item is PromiseRejectedResult => item.status === "rejected")?.reason;
    if (settled.every((item) => item.status === "rejected") && firstErr) throw firstErr;
    return this.list();
  }

  listMarketSources(): MarketSourceEntry[] { return this.sources.list(); }
  addMarketSource(input: { name?: unknown; url: unknown }): MarketSourceEntry[] { return this.sources.add(input); }
  toggleMarketSource(id: string, enabled: boolean): MarketSourceEntry[] { return this.sources.toggle(id, enabled); }
  removeMarketSource(id: string): MarketSourceEntry[] { return this.sources.remove(id); }

  private catalog() {
    return catalogEntries(this.db, this.sources.activeOrigins(), this.clientVersion, this.sources.officialOrigin());
  }

  list(): Listing[] {
    const local = this.db.prepare("SELECT manifest FROM plugin_catalog ORDER BY id").all().map((r) => JSON.parse(String(r.manifest)) as Manifest);
    const installed = new Map(this.db.prepare("SELECT * FROM installed_plugins").all().map((r) => [r.id, r]));
    const devs = new Map(this.devMounts.list().map((d) => [d.id, d]));
    const catalogList = this.catalog();
    const entries = new Map<string, Header>();
    for (const item of catalogList) entries.set(item.entry.id, item.entry);
    for (const item of local) entries.set(item.id, item);
    for (const row of installed.values()) {
      if (!entries.has(String(row.id))) entries.set(String(row.id), JSON.parse(String(row.manifest)));
    }
    for (const dev of devs.values()) entries.set(dev.id, metadata(dev.manifest));
    const available = new Set([...catalogList.map((i) => i.entry.id), ...local.map((i) => i.id)]);
    return [...entries.values()].map((manifest) => {
      const dev = devs.get(manifest.id);
      const row = installed.get(manifest.id);
      const active: Manifest | null = dev ? dev.manifest : (row ? JSON.parse(String(row.manifest)) : null);
      const previous: Manifest | null = row?.previous ? JSON.parse(String(row.previous)) : null;
      const installedCompatible = !active || supportsWorkbench(this.clientVersion, active.engines);
      const schema = active?.kind === "extension" ? active.settings : manifest.settings;
      return {
        manifest, clientVersion: this.clientVersion,
        compatible: supportsWorkbench(this.clientVersion, manifest.engines),
        requiredClient: manifest.engines?.workbench ?? legacyWorkbenchRange,
        installedCompatible,
        rollbackCompatible: !previous || supportsWorkbench(this.clientVersion, previous.engines),
        available: available.has(manifest.id), local: local.some((p) => p.id === manifest.id),
        installed: active, enabled: dev ? installedCompatible : (!!row?.enabled && installedCompatible),
        previous: previous?.version ?? null,
        ...(dev ? { devMounted: { dir: dev.dir, entry: dev.entry } } : {}),
        ...(manifest.runtime === "host" || active?.kind === "extension" && active.runtime === "host"
          ? { grantedPermissions: this.permissions.grantedList(manifest.id) } : {}),
        ...(schema?.length ? { settings: this.storage.getSettings(manifest.id, schema) } : {}),
      };
    });
  }

  async mountDevPlugin(dir: string) { await this.devMounts.mount(dir); this.syncActiveLocale(); return this.list(); }
  async reloadDevPlugin(id: string) { await this.devMounts.reload(id); this.syncActiveLocale(); return this.list(); }
  unmountDevPlugin(id: string) { this.devMounts.unmount(id); this.syncActiveLocale(); return this.list(); }
  grantPermissions(id: string, kinds: PermissionKind[]) { this.permissions.grant(id, kinds); return this.list(); }
  revokePermission(id: string, kind?: PermissionKind) { this.permissions.revoke(id, kind); return this.list(); }
  saveSettings(id: string, values: SettingValues) { this.storage.saveSettings(id, values); return this.list(); }
  storageGet(id: string, key: string) { return this.storage.kvGet(id, key); }
  storageSet(id: string, key: string, value: string) { this.storage.kvSet(id, key, value); }
  storageDelete(id: string, key: string) { this.storage.kvDelete(id, key); }
  storageList(id: string) { return this.storage.kvList(id); }

  async importURL(address: unknown) {
    if (typeof address !== "string" || address.length > 4096) throw new Error(tMain("main.plugins.urlRequired"));
    return this.import(JSON.parse((await fetchPackage(new URL(address))).toString("utf8")));
  }

  import(data: unknown) {
    const plugin = parsePackage(data);
    if (market.some((entry) => entry.id === plugin.id)) throw new Error(tMain("main.plugins.officialReserved"));
    const prior = this.list().find((p) => p.manifest.id === plugin.id);
    if (prior && !prior.local && !prior.devMounted) throw new Error(tMain("main.plugins.marketIdTaken"));
    if (prior && !prior.devMounted && JSON.stringify(prior.manifest) !== JSON.stringify(plugin)) {
      const compare = comparePluginVersions(plugin.version, prior.manifest.version);
      if (prior.manifest.kind !== plugin.kind) throw new Error(tMain("main.plugins.kindImmutable"));
      if (compare <= 0 || plugin.publisher !== prior.manifest.publisher) throw new Error(tMain("main.plugins.updateMismatch"));
    }
    this.db.prepare("INSERT OR REPLACE INTO plugin_catalog VALUES(?,?)").run(plugin.id, JSON.stringify(plugin));
    return plugin.id;
  }

  private async payload(id: string): Promise<{ plugin: Manifest; origin?: string }> {
    const row = this.db.prepare("SELECT manifest FROM plugin_catalog WHERE id=?").get(id);
    if (row) return { plugin: parsePackage(JSON.parse(String(row.manifest))) };
    const record = this.catalog().find((p) => p.entry.id === id);
    if (!record) throw new Error(tMain("main.plugins.unlisted"));
    return { plugin: await download(record.entry, record.baseUrl), origin: record.origin };
  }

  private checkCompatibility(plugin: Header) {
    if (!supportsWorkbench(this.clientVersion, plugin.engines)) {
      throw new Error(tMain("main.plugins.incompatible", {
        current: this.clientVersion, required: plugin.engines?.workbench ?? legacyWorkbenchRange,
      }));
    }
  }

  async preview(id: string | null): Promise<Theme | LocalePack | null> {
    if (id === null) { setMainPreviewLocale(null); return null; }
    const p = this.list().find((item) => item.manifest.id === id);
    if (!p?.manifest.trial || (p.manifest.kind !== "appearance.theme" && p.manifest.kind !== "i18n.locale")) {
      throw new Error(tMain("main.plugins.trialUnsupported"));
    }
    this.checkCompatibility(p.manifest);
    const result = (
      p.installed?.version === p.manifest.version &&
      (p.installed.kind === "appearance.theme" || p.installed.kind === "i18n.locale")
    ) ? p.installed : (await this.payload(id)).plugin as Theme | LocalePack;
    if (result.kind === "i18n.locale") setMainPreviewLocale(result);
    return result;
  }

  async change(id: string, action: PluginAction, variant?: string) {
    let payload: Manifest | null = null;
    let payloadOrigin: string | undefined;
    if (action === "install") {
      const candidate = this.list().find((p) => p.manifest.id === id);
      if (!candidate?.available) throw new Error(tMain("main.plugins.noInstallable"));
      this.checkCompatibility(candidate.manifest);
      if (candidate.installed && candidate.installedCompatible && comparePluginVersions(candidate.installed.version, candidate.manifest.version) > 0) {
        throw new Error(tMain("main.plugins.higherInstalled"));
      }
      const loaded = await this.payload(id);
      payload = loaded.plugin;
      payloadOrigin = loaded.origin;
      this.checkCompatibility(payload);
    }
    const p = this.list().find((item) => item.manifest.id === id);
    if (!p) throw new Error(tMain("main.plugins.notFound"));
    if ((action === "enable" || action === "select") && p.installed) this.checkCompatibility(p.installed);
    if (action === "rollback" && !p.rollbackCompatible) throw new Error(tMain("main.plugins.rollbackIncompatible"));
    this.db.exec("BEGIN IMMEDIATE");
    try {
      if (action === "install" || action === "enable") {
        if (action === "enable" && !p.installed) throw new Error(tMain("main.plugins.installFirst"));
        if (p.manifest.kind === "appearance.theme" || p.manifest.kind === "appearance.style" || p.manifest.kind === "i18n.locale") {
          this.db.prepare("UPDATE installed_plugins SET enabled=0 WHERE kind=?").run(p.manifest.kind);
        }
        if (payload) {
          if (!p.available || payload.version !== p.manifest.version || payload.kind !== p.manifest.kind) throw new Error(tMain("main.plugins.catalogChanged"));
          if (!p.local && !market.some((entry) => entry.id === id) && payloadOrigin) {
            this.db.prepare("INSERT OR REPLACE INTO installed_origins VALUES(?,?)").run(id, payloadOrigin);
          }
          const oldSelection = p.installed?.kind === "appearance.theme" || p.installed?.kind === "i18n.locale" ? p.installed.selected : undefined;
          const preferred = variant ?? (
            p.installed?.kind === "appearance.theme" && payload.kind === "appearance.theme" && payload.variants?.some((v) => v.name === oldSelection)
              ? oldSelection
              : p.installed?.kind === "i18n.locale" && payload.kind === "i18n.locale" && payload.locales.some((v) => v.locale === oldSelection)
                ? oldSelection : undefined
          );
          const installed = payload.kind === "appearance.theme"
            ? selectVariant(payload, preferred)
            : payload.kind === "i18n.locale" ? selectLocale(payload, preferred) : payload;
          this.db.prepare("INSERT INTO installed_plugins VALUES(?,?,?,1,NULL) ON CONFLICT(id) DO UPDATE SET previous=CASE WHEN json_extract(manifest,'$.version')<>json_extract(excluded.manifest,'$.version') THEN manifest ELSE previous END, manifest=excluded.manifest, enabled=1")
            .run(id, p.manifest.kind, JSON.stringify(installed));
        } else if (variant && p.installed?.kind === "appearance.theme") {
          this.db.prepare("UPDATE installed_plugins SET manifest=?, enabled=1 WHERE id=?").run(JSON.stringify(selectVariant(p.installed, variant)), id);
        } else if (variant && p.installed?.kind === "i18n.locale") {
          this.db.prepare("UPDATE installed_plugins SET manifest=?, enabled=1 WHERE id=?").run(JSON.stringify(selectLocale(p.installed, variant)), id);
        } else {
          this.db.prepare("UPDATE installed_plugins SET enabled=1 WHERE id=?").run(id);
        }
      } else if (action === "select" && variant && p.installed?.kind === "appearance.theme") {
        this.db.prepare("UPDATE installed_plugins SET manifest=? WHERE id=?").run(JSON.stringify(selectVariant(p.installed, variant)), id);
      } else if (action === "select" && variant && p.installed?.kind === "i18n.locale") {
        this.db.prepare("UPDATE installed_plugins SET manifest=? WHERE id=?").run(JSON.stringify(selectLocale(p.installed, variant)), id);
      } else if (action === "disable") {
        this.db.prepare("UPDATE installed_plugins SET enabled=0 WHERE id=?").run(id);
      } else if (action === "uninstall") {
        this.db.prepare("DELETE FROM installed_plugins WHERE id=?").run(id);
        this.db.prepare("DELETE FROM installed_origins WHERE id=?").run(id);
        this.permissions.revoke(id);
        this.storage.clearPlugin(id);
      } else if (action === "rollback" && p.previous) {
        this.db.prepare("UPDATE installed_plugins SET manifest=previous,previous=NULL WHERE id=?").run(id);
      } else throw new Error(tMain("main.plugins.actionUnavailable"));
      this.db.exec("COMMIT");
    } catch (e) { this.db.exec("ROLLBACK"); throw e; }
    this.syncActiveLocale();
    return this.list();
  }
}
