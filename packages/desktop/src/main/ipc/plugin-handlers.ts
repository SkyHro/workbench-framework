import { dialog, type BrowserWindow } from "electron";
import * as fs from "node:fs/promises";
import { MAX_PACKAGE_BYTES, type PermissionKind, type StructuredView } from "@workbench/plugin-sdk";
import type { WorkspaceItem } from "../../shared/model";
import { resolveContribution, runContributionWithEffects } from "../extensions/runtime";
import { tMain } from "../i18n";
import type { SettingValues } from "../plugins/storage";
import type { Store } from "../store";

function viewToMarkdown(view: StructuredView): string {
  const lines: string[] = view.title ? [`# ${view.title}`, ""] : [];
  for (const b of view.blocks) {
    if (b.kind === "markdown") lines.push(b.content, "");
    else if (b.kind === "metric") lines.push(`- **${b.label}**: ${b.value}${b.unit ?? ""}`);
    else if (b.kind === "badge") lines.push(`\`${b.text}\``);
    else if (b.kind === "keyValue") lines.push(...b.items.map((i) => `- **${i.key}**: ${i.value}`), "");
    else if (b.kind === "table") {
      lines.push(`| ${b.columns.join(" | ")} |`, `| ${b.columns.map(() => "---").join(" | ")} |`);
      lines.push(...b.rows.map((r) => `| ${r.join(" | ")} |`), "");
    } else if (b.kind === "section") {
      lines.push(`## ${b.title}`, "", viewToMarkdown({ kind: "structured", blocks: b.blocks }));
    }
  }
  return lines.join("\n").trim() + "\n";
}

export function registerPluginHandlers(
  handle: (name: string, fn: (...args: any[]) => unknown) => void,
  db: Store,
  currentWindow: () => BrowserWindow,
  findItem: (id: unknown) => WorkspaceItem,
  onRefresh?: () => Promise<void>,
) {
  handle("refreshMarket", () => db.plugins.refreshMarket());
  handle("plugins", () => db.plugins.list());
  handle("previewPlugin", (id) => db.plugins.preview(id));
  handle("changePlugin", (id, action, variant) => db.plugins.change(id, action, variant));
  handle("importPluginURL", (url) => db.plugins.importURL(url));
  handle("mountDevPlugin", async (dir?: string) => {
    if (dir) return db.plugins.mountDevPlugin(dir);
    const chosen = await dialog.showOpenDialog(currentWindow(), { title: tMain("main.plugins.mountDevTitle"), properties: ["openDirectory"] });
    if (chosen.canceled || !chosen.filePaths[0]) return null;
    return db.plugins.mountDevPlugin(chosen.filePaths[0]);
  });
  handle("reloadDevPlugin", (id: string) => db.plugins.reloadDevPlugin(id));
  handle("unmountDevPlugin", (id: string) => db.plugins.unmountDevPlugin(id));
  handle("grantPluginPermissions", (id: string, kinds: PermissionKind[]) => db.plugins.grantPermissions(id, kinds));
  handle("revokePluginPermission", (id: string, kind?: PermissionKind) => db.plugins.revokePermission(id, kind));
  handle("savePluginSettings", (id: string, values: SettingValues) => db.plugins.saveSettings(id, values));
  handle("importPlugin", async () => {
    const file = await dialog.showOpenDialog(currentWindow(), {
      title: tMain("main.plugins.importTitle"),
      properties: ["openFile"],
      filters: [{ name: tMain("main.plugins.manifestFilter"), extensions: ["json"] }],
    });
    if (file.canceled) return null;
    const filename = file.filePaths[0];
    if ((await fs.stat(filename)).size > MAX_PACKAGE_BYTES) throw new Error(tMain("main.plugins.sizeLimit"));
    return db.plugins.import(JSON.parse(await fs.readFile(filename, "utf8")));
  });

  handle("runExtension", async (slot, pluginId, contributionId, itemId, action) => {
    const resolve = () => resolveContribution(db.plugins.list(), slot, pluginId, contributionId);
    const { plugin, item } = resolve();
    if (item.type !== "panel") throw new Error(tMain("main.plugins.panelUnsupported"));
    const targetItem = itemId ? findItem(itemId) : undefined;
    const res = await runContributionWithEffects(plugin, item, { item: targetItem, store: db, action }, onRefresh);
    if (resolve().plugin.version !== plugin.version) throw new Error(tMain("main.plugins.updatedRetry"));
    return res;
  });

  for (const [channel, type] of [["extensionPanel", "panel"], ["extensionExport", "markdown"]] as const) {
    handle(channel, async (slot, pluginId, contributionId, itemId) => {
      const resolve = () => resolveContribution(db.plugins.list(), slot, pluginId, contributionId);
      const { plugin, item } = resolve();
      if (item.type !== type) throw new Error(tMain("main.plugins.opUnsupported"));
      const targetItem = itemId ? findItem(itemId) : undefined;
      const { output } = await runContributionWithEffects(plugin, item, { item: targetItem, store: db }, onRefresh);
      if (resolve().plugin.version !== plugin.version) throw new Error(tMain("main.plugins.updatedRetry"));
      const text = typeof output === "string" ? output : viewToMarkdown(output);
      if (type === "panel") return text;
      const result = await dialog.showSaveDialog(currentWindow(), {
        title: item.title, defaultPath: tMain("main.plugins.defaultReportFile"), filters: [{ name: "Markdown", extensions: ["md"] }],
      });
      if (result.canceled || !result.filePath) return false;
      if (resolve().plugin.version !== plugin.version) throw new Error(tMain("main.plugins.updatedRetry"));
      await fs.writeFile(result.filePath, text);
      return true;
    });
  }
}
