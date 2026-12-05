import { Message } from "@arco-design/web-react";
import {
  defaultWorkbenchSettings,
  parseWorkbenchSettings,
  serializeWorkbenchSettings,
  writeWorkbenchSettingsToStorage,
  type WorkbenchSettingsValues,
} from "../../shared/workbench-settings";
import {
  MISSING_SETTINGS_IPC_MESSAGE,
  formatWorkbenchSettingsError,
} from "../../shared/workbench-settings-errors";
import { useCatalog } from "../features/plugins/catalog-store";
import { setSidebarFold, setThemeDark, useAppearance } from "./appearance-store";
import { desk } from "./bridge";
import { t } from "./i18n";
import { useNavigationStore } from "./navigation-store";
import { applyLocalePreference, getActiveLocaleChoiceValue } from "./useLocaleEffects";

export function getCurrentWorkbenchSettings(): WorkbenchSettingsValues {
  const { historyState } = useNavigationStore.getState();
  const { dark, fold } = useAppearance.getState();
  const locale = getActiveLocaleChoiceValue(useCatalog.getState().plugins);
  return {
    historyMode: historyState.mode,
    historyLimit: historyState.limit,
    dark,
    fold,
    locale,
  };
}

export function applyWorkbenchSettings(values: WorkbenchSettingsValues): void {
  const nav = useNavigationStore.getState();
  nav.setHistoryMode(values.historyMode);
  nav.setHistoryLimit(values.historyLimit);
  setThemeDark(values.dark);
  setSidebarFold(values.fold);
  writeWorkbenchSettingsToStorage(localStorage, values);
  void applyLocalePreference(values.locale);
}

export async function exportWorkbenchSettingsFile(): Promise<boolean> {
  if (typeof desk?.exportWorkbenchSettings !== "function") {
    Message.error(t("settings.error.missingIpc") || MISSING_SETTINGS_IPC_MESSAGE);
    return false;
  }
  try {
    const content = serializeWorkbenchSettings(getCurrentWorkbenchSettings());
    const saved = await desk.exportWorkbenchSettings(content);
    if (saved) Message.success(t("settings.toast.exported"));
    return saved;
  } catch (error) {
    Message.error(formatWorkbenchSettingsError(error, t("settings.error.exportFailed")));
    return false;
  }
}

export async function importWorkbenchSettingsFile(): Promise<boolean> {
  if (typeof desk?.importWorkbenchSettings !== "function") {
    Message.error(t("settings.error.missingIpc") || MISSING_SETTINGS_IPC_MESSAGE);
    return false;
  }
  try {
    const rawText = await desk.importWorkbenchSettings();
    if (rawText === null) return false;
    const parsed = parseWorkbenchSettings(rawText, getCurrentWorkbenchSettings());
    if (!parsed.ok) {
      Message.error(parsed.error);
      return false;
    }
    applyWorkbenchSettings(parsed.values);
    const suffix =
      parsed.ignoredKeys.length > 0
        ? t("settings.toast.ignoredSuffix", { count: parsed.ignoredKeys.length })
        : "";
    Message.success(t("settings.toast.imported", { suffix }));
    return true;
  } catch (error) {
    Message.error(formatWorkbenchSettingsError(error, t("settings.error.importFailed")));
    return false;
  }
}

export function resetWorkbenchSettings(): void {
  applyWorkbenchSettings(defaultWorkbenchSettings());
  Message.success(t("settings.toast.reset"));
}
