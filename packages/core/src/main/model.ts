import type { PermissionKind, Slot } from "@skyhro/workbench-plugin-sdk";
import type { MarketSourceEntry } from "../shared/model";
import type { SupportSnapshot } from "../shared/support";
import type { ExtensionExecutionResult } from "./extensions/runtime";
import type { Listing, LocalePack, PluginAction, Theme } from "./plugins";
import type { SettingValues } from "./plugins/storage";

export * from "../shared/model";

export type SupportRefreshResult = { ok: true; latest: string | null } | { ok: false };

/** Core bridge exposed on window.desk (Electron preload or Web HTTP/SSE adapter). */
export interface CoreWorkbench {
  platformMode?: "desktop" | "web";
  supportState(): Promise<SupportSnapshot>;
  supportRefresh(): Promise<SupportRefreshResult>;
  supportRead(ids: string[]): Promise<void>;
  supportCapture(type: "error" | "unhandledrejection" | "renderer", stack?: string, eventKey?: string): Promise<void>;
  supportNote(id: string, note: string): Promise<void>;
  supportNew(): Promise<void>;
  supportSeen(ids: string[]): Promise<void>;
  supportIssue(id: string, mode: "browser" | "create", note?: string): Promise<void | { openUrl?: string }>;
  onSupportChanged(listener: () => void): () => void;
  refreshMarket(): Promise<Listing[]>;
  plugins(): Promise<Listing[]>;
  marketSources(): Promise<MarketSourceEntry[]>;
  addMarketSource(input: { name?: string; url: string }): Promise<MarketSourceEntry[]>;
  toggleMarketSource(id: string, enabled: boolean): Promise<MarketSourceEntry[]>;
  removeMarketSource(id: string): Promise<MarketSourceEntry[]>;
  previewPlugin(id: string | null): Promise<Theme | LocalePack | null>;
  changePlugin(id: string, action: PluginAction, variant?: string): Promise<Listing[]>;
  importPluginURL(url: string): Promise<string>;
  importPlugin(): Promise<string | null>;
  mountDevPlugin(dir?: string): Promise<Listing[] | null>;
  reloadDevPlugin(id: string): Promise<Listing[]>;
  unmountDevPlugin(id: string): Promise<Listing[]>;
  grantPluginPermissions(id: string, kinds: PermissionKind[]): Promise<Listing[]>;
  revokePluginPermission(id: string, kind?: PermissionKind): Promise<Listing[]>;
  savePluginSettings(id: string, values: SettingValues): Promise<Listing[]>;
  runExtension(
    slot: Slot,
    pluginId: string,
    contributionId: string,
    itemId?: string,
    action?: { id: string; formValues?: Record<string, string | number | boolean> },
  ): Promise<ExtensionExecutionResult>;
  extensionPanel(slot: Slot, pluginId: string, contributionId: string, itemId?: string): Promise<string>;
  extensionExport(slot: Slot, pluginId: string, contributionId: string, itemId?: string): Promise<boolean>;
  openExternalUrl(url: string): Promise<void>;
  exportWorkbenchSettings(content: string): Promise<boolean>;
  importWorkbenchSettings(): Promise<string | null>;
  invoke<T = unknown>(channel: string, ...args: unknown[]): Promise<T>;
  subscribe<T = unknown>(channel: string, listener: (payload: T) => void): () => void;
}
