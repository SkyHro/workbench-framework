import { app, BrowserWindow, dialog, ipcMain, nativeTheme, shell } from "electron";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { pathToFileURL } from "node:url";
import { MAX_PACKAGE_BYTES } from "@skyhro/workbench-plugin-sdk";
import { initialWindowBackgroundColor } from "../shared/workbench-settings";
import {
  captureCoreHandlerError,
  initExtraMessages,
  wireCoreAndAppHandlers,
  type WorkbenchBaseOptions,
  type WorkbenchHostContext,
} from "./core-setup";
import { tMain } from "./i18n";
import { CoreStore } from "./store";
import { loadWindowBounds, trackWindowBounds } from "./window-bounds";

export type AppMainContext = WorkbenchHostContext;

export interface WorkbenchMainOptions extends WorkbenchBaseOptions {
  pagePath: string;
  iconPath?: string;
  dbName?: string;
}

const LOCALE_AFFECTING = new Set(["previewPlugin", "changePlugin", "mountDevPlugin", "reloadDevPlugin", "unmountDevPlugin"]);

/** Boots Electron BrowserWindow, SQLite stores, plugin runtime and IPC handlers. */
export function createWorkbenchMain(options: WorkbenchMainOptions): void {
  initExtraMessages(options.extraMessages);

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
        captureCoreHandlerError(core, prefix, name, error);
        throw error;
      }
    });
  }

  function setupHandlers() {
    wireCoreAndAppHandlers(
      core,
      options,
      (name, fn) => registerIpc("desk:", name, fn),
      (ch, fn) => registerIpc("app:", ch, fn),
      () => win?.webContents.send("desk:supportChanged"),
      (ch, payload) => { win?.webContents.send("app:" + ch, payload); },
      {
        openExternal: (url) => shell.openExternal(url),
        pickDevDirectory: async () => {
          const chosen = await dialog.showOpenDialog(win!, { title: tMain("main.plugins.mountDevTitle"), properties: ["openDirectory"] });
          return chosen.canceled || !chosen.filePaths[0] ? null : chosen.filePaths[0];
        },
        pickPluginJson: async () => {
          const file = await dialog.showOpenDialog(win!, {
            title: tMain("main.plugins.importTitle"),
            properties: ["openFile"],
            filters: [{ name: tMain("main.plugins.manifestFilter"), extensions: ["json"] }],
          });
          if (file.canceled || !file.filePaths[0]) return null;
          if ((await fs.stat(file.filePaths[0])).size > MAX_PACKAGE_BYTES) throw new Error(tMain("main.plugins.sizeLimit"));
          return JSON.parse(await fs.readFile(file.filePaths[0], "utf8"));
        },
        saveMarkdown: async (title, defaultPath, content) => {
          const res = await dialog.showSaveDialog(win!, { title, defaultPath, filters: [{ name: "Markdown", extensions: ["md"] }] });
          if (res.canceled || !res.filePath) return false;
          await fs.writeFile(res.filePath, content, "utf8");
          return true;
        },
        saveSettings: async (content) => {
          const res = await dialog.showSaveDialog(win!, {
            title: tMain("main.settings.exportTitle"),
            defaultPath: "workbench-settings.json",
            filters: [{ name: tMain("main.settings.jsonFilter"), extensions: ["json"] }],
          });
          if (res.canceled || !res.filePath) return false;
          await fs.writeFile(res.filePath, content, "utf8");
          return true;
        },
        readSettings: async () => {
          const file = await dialog.showOpenDialog(win!, {
            title: tMain("main.settings.importTitle"),
            properties: ["openFile"],
            filters: [{ name: tMain("main.settings.jsonFilter"), extensions: ["json"] }],
          });
          if (file.canceled || !file.filePaths[0]) return null;
          if ((await fs.stat(file.filePaths[0])).size > 1024 * 1024) throw new Error(tMain("main.settings.sizeLimit"));
          return fs.readFile(file.filePaths[0], "utf8");
        },
      },
    );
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
