import type { DatabaseSync } from "node:sqlite";
import { registerExtraMessages } from "../shared/i18n";
import type { CorePluginItem } from "../shared/model";
import { tMain } from "./i18n";
import { registerPluginHandlers, type PluginHostBridge } from "./ipc/plugin-handlers";
import { registerSettingsHandlers, type SettingsHostUI } from "./ipc/settings-handlers";
import type { CoreStore } from "./store";
import { supportHandlers } from "./support/handlers";

export interface WorkbenchHostContext {
  db: DatabaseSync;
  core: CoreStore;
  handleApp: (channel: string, fn: (...args: any[]) => unknown) => void;
  notifyApp: (channel: string, payload?: unknown) => void;
}

export interface WorkbenchBaseOptions {
  title?: string;
  issueRepo?: string;
  defaultMarketUrl?: string;
  defaultMarketName?: string;
  extraMessages?: Record<string, string>;
  migrations?: (db: DatabaseSync) => void;
  registerHandlers?: (ctx: WorkbenchHostContext) => void;
  resolveItem?: (db: DatabaseSync, id: unknown) => CorePluginItem | Promise<CorePluginItem>;
  listItems?: (db: DatabaseSync) => CorePluginItem[] | Promise<CorePluginItem[]>;
  onRefresh?: (ctx: WorkbenchHostContext) => Promise<void>;
}

export interface HostPlatformCallbacks extends SettingsHostUI, Pick<PluginHostBridge, "pickPluginJson" | "pickDevDirectory" | "saveMarkdown"> {}

export function initExtraMessages(extraMessages?: Record<string, string>): void {
  if (extraMessages) registerExtraMessages(extraMessages);
}

/** Shared core + app handler wiring used by both Electron Main and Web HTTP server. */
export function wireCoreAndAppHandlers(
  core: CoreStore,
  options: WorkbenchBaseOptions,
  registerCore: (name: string, fn: (...args: any[]) => unknown) => void,
  registerApp: (channel: string, fn: (...args: any[]) => unknown) => void,
  notifySupport: () => void,
  notifyApp: (channel: string, payload?: unknown) => void,
  hostCallbacks: HostPlatformCallbacks = {},
): WorkbenchHostContext {
  const ctx: WorkbenchHostContext = {
    db: core.getDb(),
    core,
    handleApp: registerApp,
    notifyApp,
  };
  core.support.changed = notifySupport;
  supportHandlers(registerCore, core.support, {
    issueRepo: options.issueRepo,
    marketUrl: options.defaultMarketUrl,
    openExternal: hostCallbacks.openExternal,
  });
  registerPluginHandlers(registerCore, core.plugins, {
    resolveItem: options.resolveItem ? (id) => options.resolveItem!(core.getDb(), id) : undefined,
    listItems: options.listItems ? () => options.listItems!(core.getDb()) : undefined,
    onRefresh: options.onRefresh ? () => options.onRefresh!(ctx) : undefined,
    pickPluginJson: hostCallbacks.pickPluginJson,
    pickDevDirectory: hostCallbacks.pickDevDirectory,
    saveMarkdown: hostCallbacks.saveMarkdown,
  });
  registerSettingsHandlers(registerCore, hostCallbacks);
  options.registerHandlers?.(ctx);
  return ctx;
}

export function captureCoreHandlerError(core: CoreStore, prefix: "desk:" | "app:", name: string, error: unknown): void {
  if (prefix === "desk:" && !name.startsWith("support")) {
    core.support.capture(tMain("main.ipc.operationFailed"), name, error);
  }
}
