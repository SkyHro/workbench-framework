import type { PermissionKind, Slot } from "@workbench/plugin-sdk";
import type { CreateWorkspaceItemInput, WorkspaceItem } from "../shared/model";
import type { SupportSnapshot } from "../shared/support";
import type { ExtensionExecutionResult } from "./extensions/runtime";
import type { Listing, LocalePack, PluginAction, Theme } from "./plugins";
import type { SettingValues } from "./plugins/storage";

export * from "../shared/model";

export type SupportRefreshResult = { ok: true; latest: string | null } | { ok: false };

export interface Workbench {
  supportState(): Promise<SupportSnapshot>;
  supportRefresh(): Promise<SupportRefreshResult>;
  supportRead(ids: string[]): Promise<void>;
  supportCapture(type: "error" | "unhandledrejection" | "renderer", stack?: string, eventKey?: string): Promise<void>;
  supportNote(id: string, note: string): Promise<void>;
  supportNew(): Promise<void>;
  supportSeen(ids: string[]): Promise<void>;
  supportIssue(id: string, mode: "browser" | "create", note?: string): Promise<void>;
  onSupportChanged(listener: () => void): () => void;
  onWorkspaceChanged(listener: () => void): () => void;
  items(): Promise<WorkspaceItem[]>;
  createItem(input: CreateWorkspaceItemInput): Promise<WorkspaceItem>;
  deleteItem(id: string): Promise<void>;
  refreshWorkspace(): Promise<WorkspaceItem[]>;
  refreshMarket(): Promise<Listing[]>;
  plugins(): Promise<Listing[]>;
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
}
