import { tMain } from "../i18n";

export interface SettingsHostUI {
  openExternal?: (url: string) => Promise<void>;
  saveSettings?: (content: string) => Promise<boolean>;
  readSettings?: () => Promise<string | null>;
}

export function registerSettingsHandlers(
  handle: (name: string, fn: (...args: any[]) => unknown) => void,
  hostUi: SettingsHostUI = {},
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
    if (hostUi.openExternal) {
      await hostUi.openExternal(parsed.href);
      return;
    }
    return { openUrl: parsed.href };
  });

  handle("exportWorkbenchSettings", async (content: unknown) => {
    if (typeof content !== "string" || !content.trim()) {
      throw new Error(tMain("main.settings.invalidContent"));
    }
    if (!hostUi.saveSettings) return false;
    return hostUi.saveSettings(content);
  });

  handle("importWorkbenchSettings", async () => {
    if (!hostUi.readSettings) return null;
    return hostUi.readSettings();
  });
}
