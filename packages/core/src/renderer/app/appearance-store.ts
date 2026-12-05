import { create } from "zustand";
import { WORKBENCH_SETTING_DEFINITIONS } from "../../shared/workbench-settings";

export const useAppearance = create(() => ({
  fold: WORKBENCH_SETTING_DEFINITIONS.fold.readStorage(localStorage.getItem(WORKBENCH_SETTING_DEFINITIONS.fold.storageKey)),
  dark: WORKBENCH_SETTING_DEFINITIONS.dark.readStorage(
    localStorage.getItem(WORKBENCH_SETTING_DEFINITIONS.dark.storageKey),
    matchMedia("(prefers-color-scheme:dark)").matches,
  ),
}));

export function setSidebarFold(fold: boolean) {
  localStorage.setItem(
    WORKBENCH_SETTING_DEFINITIONS.fold.storageKey,
    WORKBENCH_SETTING_DEFINITIONS.fold.writeStorage(fold),
  );
  useAppearance.setState({ fold });
}

export function setThemeDark(dark: boolean) {
  localStorage.setItem(
    WORKBENCH_SETTING_DEFINITIONS.dark.storageKey,
    WORKBENCH_SETTING_DEFINITIONS.dark.writeStorage(dark),
  );
  useAppearance.setState({ dark });
}

export function toggleSidebar() {
  setSidebarFold(!useAppearance.getState().fold);
}

export function toggleTheme() {
  setThemeDark(!useAppearance.getState().dark);
}
