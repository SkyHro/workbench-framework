import type { DatabaseSync } from "node:sqlite";
import { tMain } from "../i18n";
import type { SettingField } from "@skyhro/workbench-plugin-sdk";

const MAX_KV_KEYS = 200;
const MAX_KV_BYTES = 1024 * 1024;

export type SettingValues = Record<string, string | number | boolean>;

export class PluginStorage {
  constructor(private db: DatabaseSync) {
    db.exec(`CREATE TABLE IF NOT EXISTS plugin_settings (plugin_id TEXT PRIMARY KEY, values_json TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS plugin_storage (plugin_id TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY(plugin_id, key))`);
  }

  getSettings(pluginId: string, schema?: readonly SettingField[]): SettingValues {
    const row = this.db.prepare("SELECT values_json FROM plugin_settings WHERE plugin_id=?").get(pluginId);
    const saved: SettingValues = row ? JSON.parse(String(row.values_json)) : {};
    const out: SettingValues = { ...saved };
    for (const field of schema ?? []) {
      if (out[field.id] === undefined && field.defaultValue !== undefined) {
        out[field.id] = field.defaultValue;
      }
    }
    return out;
  }

  saveSettings(pluginId: string, values: SettingValues) {
    const clean: SettingValues = {};
    for (const [k, v] of Object.entries(values)) {
      if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") clean[k] = v;
    }
    this.db.prepare("INSERT OR REPLACE INTO plugin_settings VALUES(?,?)").run(pluginId, JSON.stringify(clean));
    return clean;
  }

  kvGet(pluginId: string, key: string): string | null {
    const row = this.db.prepare("SELECT value FROM plugin_storage WHERE plugin_id=? AND key=?").get(pluginId, key);
    return row ? String(row.value) : null;
  }

  kvSet(pluginId: string, key: string, value: string) {
    if (key.length > 128) throw new Error(tMain("main.plugins.kvKeyTooLong"));
    const rows = this.db.prepare("SELECT key, value FROM plugin_storage WHERE plugin_id=?").all(pluginId);
    const total = rows.reduce((sum, r) => sum + (String(r.key) === key ? 0 : Buffer.byteLength(String(r.value))), 0) + Buffer.byteLength(value);
    if (rows.length >= MAX_KV_KEYS && !rows.some((r) => String(r.key) === key)) {
      throw new Error(tMain("main.plugins.kvKeyLimit"));
    }
    if (total > MAX_KV_BYTES) throw new Error(tMain("main.plugins.kvSizeLimit"));
    this.db.prepare("INSERT OR REPLACE INTO plugin_storage VALUES(?,?,?)").run(pluginId, key, value);
  }

  kvDelete(pluginId: string, key: string) {
    this.db.prepare("DELETE FROM plugin_storage WHERE plugin_id=? AND key=?").run(pluginId, key);
  }

  kvList(pluginId: string): string[] {
    return this.db.prepare("SELECT key FROM plugin_storage WHERE plugin_id=? ORDER BY key").all(pluginId).map((r) => String(r.key));
  }

  clearPlugin(pluginId: string) {
    this.db.prepare("DELETE FROM plugin_settings WHERE plugin_id=?").run(pluginId);
    this.db.prepare("DELETE FROM plugin_storage WHERE plugin_id=?").run(pluginId);
  }
}
