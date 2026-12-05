import { app, BrowserWindow, ipcMain, nativeTheme } from "electron";
import * as path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { registerExtraMessages } from "../shared/i18n";
import type { CorePluginItem } from "../shared/model";
import { initialWindowBackgroundColor } from "../shared/workbench-settings";
import { tMain } from "./i18n";
import { registerPluginHandlers } from "./ipc/plugin-handlers";
import { registerSettingsHandlers } from "./ipc/settings-handlers";
import { CoreStore } from "./store";
import { supportHandlers } from "./support/handlers";
import { loadWindowBounds, trackWindowBounds } from "./window-bounds";

export interface AppMainContext {
  db: DatabaseSync;
  core: CoreStore;
  win: () => BrowserWindow;
  handleApp: (channel: string, fn: (...args: any[]) => unknown) => void;
  notifyApp: (channel: string, payload?: unknown) => void;
}

export interface WorkbenchMainOptions {
  pagePath: string;
  iconPath?: string;
  title?: string;
  dbName?: string;
  issueRepo?: string;
  defaultMarketUrl?: string;
  defaultMarketName?: string;
  extraMessages?: Record<string, string>;
  migrations?: (db: DatabaseSync) => void;
  registerHandlers?: (ctx: AppMainContext) => void;
  resolveItem?: (db: DatabaseSync, id: unknown) => CorePluginItem | Promise<CorePluginItem>;
  listItems?: (db: DatabaseSync) => CorePluginItem[] | Promise<CorePluginItem[]>;
  onRefresh?: (ctx: AppMainContext) => Promise<void>;
}

const LOCALE_AFFECTING = new Set(["previewPlugin", "changePlugin", "mountDevPlugin", "reloadDevPlugin", "unmountDevPlugin"]);

/** Boots Electron BrowserWindow, SQLite stores, plugin runtime and IPC handlers. */
export function createWorkbenchMain(options: WorkbenchMainOptions): void {
  if (options.extraMessages) registerExtraMessages(options.extraMessages);

  let win: BrowserWindow | null = null;
  let core: CoreStore;
  const pageUrl = pathToFileURL(options.pagePath).href;

  function syncWindowTitle() {
    if (win && !win.isDestroyed()) win.setTitle(options.title ?? tMain("app.title"));
  }

  function assertSender(e: Electron.IpcMainInvokeEvent) {
    if (!win || e.sender !== win.webContents || e.senderFrame !== win.webContents.mainFrame || e.senderFrame.url !== pageUrl) {
      throw new Error(tMain("main.ipc.invalidOrigin"));
    }
  }

  function registerIpc(prefix: "desk:" | "app:", name: string, fn: (...args: any[]) => unknown) {
    ipcMain.handle(prefix + name, async (e, ...args) => {
      assertSender(e);
      try {
        const result = await fn(...args);
        if (prefix === "desk:" && LOCALE_AFFECTING.has(name)) syncWindowTitle();
        return result;
      } catch (error) {
        if (!name.startsWith("support")) core.support.capture(tMain("main.ipc.operationFailed"), name, error);
        throw error;
      }
    });
  }

  function setupHandlers() {
    const handleCore = (name: string, fn: (...args: any[]) => unknown) => registerIpc("desk:", name, fn);
    const appCtx: AppMainContext = {
      db: core.getDb(),
      core,
      win: () => win!,
      handleApp: (channel, fn) => registerIpc("app:", channel, fn),
      notifyApp: (channel, payload) => { win?.webContents.send("app:" + channel, payload); },
    };

    core.support.changed = () => win?.webContents.send("desk:supportChanged");
    supportHandlers(handleCore, core.support, { issueRepo: options.issueRepo, marketUrl: options.defaultMarketUrl });
    registerPluginHandlers(handleCore, core.plugins, () => win!, {
      resolveItem: options.resolveItem ? (id) => options.resolveItem!(core.getDb(), id) : undefined,
      listItems: options.listItems ? () => options.listItems!(core.getDb()) : undefined,
      onRefresh: options.onRefresh ? () => options.onRefresh!(appCtx) : undefined,
    });
    registerSettingsHandlers(handleCore, () => win!);
    options.registerHandlers?.(appCtx);
  }

  function openWindow() {
    const userDataDir = app.getPath("userData");
    const bounds = loadWindowBounds(userDataDir);
    win = new BrowserWindow({
      title: options.title ?? tMain("app.title"),
      ...(options.iconPath ? { icon: options.iconPath } : {}),
      width: bounds.width,
      height: bounds.height,
      ...(bounds.x !== undefined && bounds.y !== undefined ? { x: bounds.x, y: bounds.y } : {}),
      minWidth: 660,
      minHeight: 480,
      backgroundColor: initialWindowBackgroundColor(nativeTheme.shouldUseDarkColors),
      ...(process.platform === "darwin" ? { titleBarStyle: "hiddenInset" as const, trafficLightPosition: { x: 16, y: 12 } } : {}),
      webPreferences: {
        preload: path.join(__dirname, "preload.js"),
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
      },
    });
    if (bounds.maximized) win.maximize();
    trackWindowBounds(win, userDataDir);
    win.webContents.on("render-process-gone", (_event, details) => {
      if (details.reason !== "clean-exit") core.support.capture(tMain("main.ipc.rendererGone"), details.reason);
    });
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", (e) => e.preventDefault());
    win.on("closed", () => { win = null; });
    void win.loadFile(options.pagePath);
  }

  app.whenReady().then(() => {
    if (!app.isPackaged && options.iconPath) app.dock?.setIcon(options.iconPath);
    const dbPath = path.join(app.getPath("userData"), options.dbName ?? "workbench.sqlite");
    core = new CoreStore(dbPath, app.getVersion(), {
      market: { defaultUrl: options.defaultMarketUrl, defaultName: options.defaultMarketName },
      migrations: options.migrations,
    });
    setupHandlers();
    openWindow();
    app.on("activate", () => { if (!win) openWindow(); });
  });

  app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
}
