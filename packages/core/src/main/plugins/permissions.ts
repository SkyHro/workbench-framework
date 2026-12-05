import type { DatabaseSync } from "node:sqlite";
import type { Extension, PermissionKind } from "@skyhro/workbench-plugin-sdk";

export class PluginPermissions {
  constructor(private db: DatabaseSync) {
    db.exec("CREATE TABLE IF NOT EXISTS plugin_permissions (plugin_id TEXT NOT NULL, kind TEXT NOT NULL, granted INTEGER NOT NULL, PRIMARY KEY(plugin_id, kind))");
  }

  grantedList(pluginId: string): PermissionKind[] {
    return this.db
      .prepare("SELECT kind FROM plugin_permissions WHERE plugin_id=? AND granted=1 ORDER BY kind")
      .all(pluginId)
      .map((r) => String(r.kind) as PermissionKind);
  }

  grant(pluginId: string, kinds: readonly PermissionKind[]) {
    const stmt = this.db.prepare("INSERT OR REPLACE INTO plugin_permissions VALUES(?,?,1)");
    for (const kind of kinds) stmt.run(pluginId, kind);
  }

  revoke(pluginId: string, kind?: PermissionKind) {
    if (kind) this.db.prepare("DELETE FROM plugin_permissions WHERE plugin_id=? AND kind=?").run(pluginId, kind);
    else this.db.prepare("DELETE FROM plugin_permissions WHERE plugin_id=?").run(pluginId);
  }

  missing(plugin: Pick<Extension, "id" | "runtime" | "permissions">): PermissionKind[] {
    if (plugin.runtime !== "host" || !plugin.permissions?.length) return [];
    const granted = new Set(this.grantedList(plugin.id));
    return plugin.permissions.map((p) => p.kind).filter((k) => !granted.has(k));
  }
}
