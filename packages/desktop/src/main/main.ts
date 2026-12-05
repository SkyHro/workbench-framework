import { app, BrowserWindow, ipcMain, nativeTheme } from "electron";
import * as path from "node:path";
import { pathToFileURL } from "node:url";
import { initialWindowBackgroundColor } from "../shared/workbench-settings";
import { tMain } from "./i18n";
import { registerPluginHandlers } from "./ipc/plugin-handlers";
import { registerSettingsHandlers } from "./ipc/settings-handlers";
import { registerWorkspaceHandlers } from "./ipc/workspace-handlers";
import { Store } from "./store";
import { supportHandlers } from "./support/handlers";
import { loadWindowBounds, trackWindowBounds } from "./window-bounds";

const page = path.join(__dirname, "../ui/index.html");
const appIcon = path.join(__dirname, "../ui/workbench.png");
let win: BrowserWindow | null = null;
let db: Store;

function findItem(id: unknown) {
  const item = db.findItem(id);
  if (item) return item;
  throw new Error(tMain("main.ipc.itemNotFound"));
}

function syncWindowTitle() {
  if (win && !win.isDestroyed()) {
    win.setTitle(tMain("app.title"));
  }
}

function notifyWorkspaceChanged() {
  win?.webContents.send("desk:workspaceChanged");
}

function handlers() {
  function handle(name: string, fn: (...args: any[]) => unknown) {
    ipcMain.handle("desk:" + name, async (e, ...args) => {
      if (
        !win ||
        e.sender !== win.webContents ||
        e.senderFrame !== win.webContents.mainFrame ||
        e.senderFrame.url !== pathToFileURL(page).href
      ) {
        throw new Error(tMain("main.ipc.invalidOrigin"));
      }
      try {
        const result = await fn(...args);
        if (
          name === "previewPlugin" ||
          name === "changePlugin" ||
          name === "mountDevPlugin" ||
          name === "reloadDevPlugin" ||
          name === "unmountDevPlugin"
        ) {
          syncWindowTitle();
        }
        return result;
      } catch (error) {
        if (!name.startsWith("support")) db.support.capture(tMain("main.ipc.operationFailed"), name, error);
        throw error;
      }
    });
  }
  db.support.changed = () => win?.webContents.send("desk:supportChanged");
  supportHandlers(handle, db.support);
  registerWorkspaceHandlers(handle, db, notifyWorkspaceChanged);
  registerPluginHandlers(handle, db, () => win!, findItem, async () => {
    notifyWorkspaceChanged();
  });
  registerSettingsHandlers(handle, () => win!);
}

function openWindow() {
  const userDataDir = app.getPath("userData");
  const bounds = loadWindowBounds(userDataDir);
  win = new BrowserWindow({
    title: tMain("app.title"),
    icon: appIcon,
    width: bounds.width,
    height: bounds.height,
    ...(bounds.x !== undefined && bounds.y !== undefined ? { x: bounds.x, y: bounds.y } : {}),
    minWidth: 660,
    minHeight: 480,
    backgroundColor: initialWindowBackgroundColor(nativeTheme.shouldUseDarkColors),
    ...(process.platform === "darwin"
      ? {
          titleBarStyle: "hiddenInset" as const,
          trafficLightPosition: { x: 16, y: 12 },
        }
      : {}),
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
    if (details.reason !== "clean-exit") db.support.capture(tMain("main.ipc.rendererGone"), details.reason);
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", e => e.preventDefault());
  win.on("closed", () => { win = null; });
  void win.loadFile(page);
}

app.whenReady().then(() => {
  if (!app.isPackaged) app.dock?.setIcon(appIcon);
  db = new Store(path.join(app.getPath("userData"), "workbench.sqlite"), app.getVersion());
  handlers();
  openWindow();
  app.on("activate", () => {
    if (!win) openWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
