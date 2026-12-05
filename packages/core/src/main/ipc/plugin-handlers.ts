import type { PermissionKind, StructuredView } from "@skyhro/workbench-plugin-sdk";
import type { CorePluginItem } from "../../shared/model";
import { resolveContribution, runContributionWithEffects } from "../extensions/runtime";
import { tMain } from "../i18n";
import type { PluginRegistry } from "../plugins";
import type { SettingValues } from "../plugins/storage";

export interface PluginHostBridge {
  resolveItem?: (id: unknown) => CorePluginItem | Promise<CorePluginItem>;
  listItems?: () => CorePluginItem[] | Promise<CorePluginItem[]>;
  onRefresh?: () => Promise<void>;
  pickPluginJson?: () => Promise<unknown | null>;
  pickDevDirectory?: () => Promise<string | null>;
  saveMarkdown?: (title: string, defaultName: string, content: string) => Promise<boolean>;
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
    const targetDir = dir || (bridge.pickDevDirectory ? await bridge.pickDevDirectory() : null);
    return targetDir ? plugins.mountDevPlugin(targetDir) : null;
  });
  handle("reloadDevPlugin", (id: string) => plugins.reloadDevPlugin(id));
  handle("unmountDevPlugin", (id: string) => plugins.unmountDevPlugin(id));
  handle("grantPluginPermissions", (id: string, kinds: PermissionKind[]) => plugins.grantPermissions(id, kinds));
  handle("revokePluginPermission", (id: string, kind?: PermissionKind) => plugins.revokePermission(id, kind));
  handle("savePluginSettings", (id: string, values: SettingValues) => plugins.saveSettings(id, values));
  handle("importPlugin", async (rawData?: unknown) => {
    const data = rawData !== undefined ? rawData : (bridge.pickPluginJson ? await bridge.pickPluginJson() : null);
    return data == null ? null : plugins.import(data);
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
    handle(channel, async (slot, pluginId, contributionId, itemId, options?: { returnText?: boolean }) => {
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
      const defaultName = tMain("main.plugins.defaultReportFile");
      if (options?.returnText) return { filename: defaultName, content: text };
      if (!bridge.saveMarkdown) throw new Error(tMain("main.plugins.opUnsupported"));
      return bridge.saveMarkdown(item.title, defaultName, text);
    });
  }
}
