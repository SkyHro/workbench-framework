import { dialog, type BrowserWindow } from "electron";
import * as fs from "node:fs/promises";
import { MAX_PACKAGE_BYTES, type PermissionKind, type StructuredView } from "@workbench/plugin-sdk";
import type { CorePluginItem } from "../../shared/model";
import { resolveContribution, runContributionWithEffects } from "../extensions/runtime";
import { tMain } from "../i18n";
import type { PluginRegistry } from "../plugins";
import type { SettingValues } from "../plugins/storage";

export interface PluginHostBridge {
  resolveItem?: (id: unknown) => CorePluginItem | Promise<CorePluginItem>;
  listItems?: () => CorePluginItem[] | Promise<CorePluginItem[]>;
  onRefresh?: () => Promise<void>;
}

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
  plugins: PluginRegistry,
  currentWindow: () => BrowserWindow,
  bridge: PluginHostBridge = {},
) {
  handle("refreshMarket", () => plugins.refreshMarket());
  handle("plugins", () => plugins.list());
  handle("marketSources", () => plugins.listMarketSources());
  handle("addMarketSource", (input) => plugins.addMarketSource(input));
  handle("toggleMarketSource", (id: string, enabled: boolean) => plugins.toggleMarketSource(id, enabled));
  handle("removeMarketSource", (id: string) => plugins.removeMarketSource(id));
  handle("previewPlugin", (id) => plugins.preview(id));
  handle("changePlugin", (id, action, variant) => plugins.change(id, action, variant));
  handle("importPluginURL", (url) => plugins.importURL(url));
  handle("mountDevPlugin", async (dir?: string) => {
    if (dir) return plugins.mountDevPlugin(dir);
    const chosen = await dialog.showOpenDialog(currentWindow(), { title: tMain("main.plugins.mountDevTitle"), properties: ["openDirectory"] });
    if (chosen.canceled || !chosen.filePaths[0]) return null;
    return plugins.mountDevPlugin(chosen.filePaths[0]);
  });
  handle("reloadDevPlugin", (id: string) => plugins.reloadDevPlugin(id));
  handle("unmountDevPlugin", (id: string) => plugins.unmountDevPlugin(id));
  handle("grantPluginPermissions", (id: string, kinds: PermissionKind[]) => plugins.grantPermissions(id, kinds));
  handle("revokePluginPermission", (id: string, kind?: PermissionKind) => plugins.revokePermission(id, kind));
  handle("savePluginSettings", (id: string, values: SettingValues) => plugins.saveSettings(id, values));
  handle("importPlugin", async () => {
    const file = await dialog.showOpenDialog(currentWindow(), {
      title: tMain("main.plugins.importTitle"),
      properties: ["openFile"],
      filters: [{ name: tMain("main.plugins.manifestFilter"), extensions: ["json"] }],
    });
    if (file.canceled) return null;
    const filename = file.filePaths[0];
    if ((await fs.stat(filename)).size > MAX_PACKAGE_BYTES) throw new Error(tMain("main.plugins.sizeLimit"));
    return plugins.import(JSON.parse(await fs.readFile(filename, "utf8")));
  });

  const findItem = async (itemId: unknown) => {
    if (!itemId) return undefined;
    if (!bridge.resolveItem) throw new Error(tMain("main.ipc.itemNotFound"));
    return bridge.resolveItem(itemId);
  };

  handle("runExtension", async (slot, pluginId, contributionId, itemId, action) => {
    const resolve = () => resolveContribution(plugins.list(), slot, pluginId, contributionId);
    const { plugin, item } = resolve();
    if (item.type !== "panel") throw new Error(tMain("main.plugins.panelUnsupported"));
    const targetItem = await findItem(itemId);
    const res = await runContributionWithEffects(
      plugin, item, { item: targetItem, plugins, listItems: bridge.listItems, action }, bridge.onRefresh,
    );
    if (resolve().plugin.version !== plugin.version) throw new Error(tMain("main.plugins.updatedRetry"));
    return res;
  });

  for (const [channel, type] of [["extensionPanel", "panel"], ["extensionExport", "markdown"]] as const) {
    handle(channel, async (slot, pluginId, contributionId, itemId) => {
      const resolve = () => resolveContribution(plugins.list(), slot, pluginId, contributionId);
      const { plugin, item } = resolve();
      if (item.type !== type) throw new Error(tMain("main.plugins.opUnsupported"));
      const targetItem = await findItem(itemId);
      const { output } = await runContributionWithEffects(
        plugin, item, { item: targetItem, plugins, listItems: bridge.listItems }, bridge.onRefresh,
      );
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
