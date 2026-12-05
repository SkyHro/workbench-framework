import { dialog, shell, type BrowserWindow } from "electron";
import * as fs from "node:fs/promises";
import { tMain } from "../i18n";

const MAX_SETTINGS_BYTES = 1024 * 1024;

export function registerSettingsHandlers(
  handle: (name: string, fn: (...args: any[]) => unknown) => void,
  currentWindow: () => BrowserWindow,
) {
  handle("openExternalUrl", async (raw: unknown) => {
    if (typeof raw !== "string" || !raw.trim()) throw new Error(tMain("main.support.urlInvalid"));
    let parsed: URL;
    try {
      parsed = new URL(raw.trim());
    } catch {
      throw new Error(tMain("main.support.urlFormatInvalid"));
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error(tMain("main.support.urlHttpOnly"));
    }
    await shell.openExternal(parsed.href);
  });

  handle("exportWorkbenchSettings", async (content: unknown) => {
    if (typeof content !== "string" || !content.trim()) {
      throw new Error(tMain("main.settings.invalidContent"));
    }
    const result = await dialog.showSaveDialog(currentWindow(), {
      title: tMain("main.settings.exportTitle"),
      defaultPath: "workbench-settings.json",
      filters: [{ name: tMain("main.settings.jsonFilter"), extensions: ["json"] }],
    });
    if (result.canceled || !result.filePath) return false;
    await fs.writeFile(result.filePath, content, "utf8");
    return true;
  });

  handle("importWorkbenchSettings", async () => {
    const file = await dialog.showOpenDialog(currentWindow(), {
      title: tMain("main.settings.importTitle"),
      properties: ["openFile"],
      filters: [{ name: tMain("main.settings.jsonFilter"), extensions: ["json"] }],
    });
    if (file.canceled || !file.filePaths[0]) return null;
    const filename = file.filePaths[0];
    if ((await fs.stat(filename)).size > MAX_SETTINGS_BYTES) {
      throw new Error(tMain("main.settings.sizeLimit"));
    }
    return fs.readFile(filename, "utf8");
  });
}
