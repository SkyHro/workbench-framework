import { Message } from "@arco-design/web-react";
import { create } from "zustand";
import type { HistoryMode } from "../../shared/workbench-settings";
import {
  WORKBENCH_SETTING_DEFINITIONS,
  clampHistoryLimit,
  readWorkbenchSettingsFromStorage,
} from "../../shared/workbench-settings";
import type { MarketCategory } from "../features/plugins/PluginIdentity";
import { getAppConfig } from "./app-registry";
import { t } from "./i18n";
import { primaryBucketKeyOf, restorePage, type Page } from "./navigation";
import {
  canStepHistory,
  createHistoryState,
  pushHistorySnapshot,
  setHistoryLimit as applyHistoryLimit,
  stepHistory,
  switchHistoryMode,
  type HistoryState,
  type MarketTab,
  type NavSnapshot,
  type SupportTab,
} from "./navigation-history";

type DirtyChecker = () => boolean;
const dirtyCheckers = new Set<DirtyChecker>();

export function registerDirtyGuard(checker: DirtyChecker) {
  dirtyCheckers.add(checker);
  return () => { dirtyCheckers.delete(checker); };
}

export function guardNavigation(action: () => void) {
  const hasDirty = [...dirtyCheckers].some((fn) => fn());
  if (hasDirty) {
    Message.warning({ id: "dirty-draft-hint", content: t("app.unsavedPrompt"), duration: 3500 });
  }
  action();
}

interface NavigationState extends NavSnapshot {
  historyState: HistoryState;
  marketQuery: string;
  scrollTops: Record<string, number>;
  setMarketQuery: (marketQuery: string) => void;
  setScrollTop: (bucketKey: string, top: number) => void;
  selectMarketTab: (marketTab: MarketTab) => void;
  selectMarketCategory: (marketCategory: MarketCategory) => void;
  setMarketDetail: (marketDetail: string) => void;
  setSupportTab: (supportTab: SupportTab) => void;
  openExtensionPage: (key: string) => void;
  navigate: (page: Page) => void;
  setPage: (page: Page) => void;
  setSelected: (selected: string) => void;
  setHistoryMode: (mode: HistoryMode) => void;
  setHistoryLimit: (limit: number) => void;
  syncDefaultPage: (page: Page) => void;
  goBack: () => void;
  goForward: () => void;
}

function pickSnapshot(state: NavSnapshot): NavSnapshot {
  return {
    page: state.page, selected: state.selected, marketTab: state.marketTab,
    marketCategory: state.marketCategory, marketDetail: state.marketDetail,
    supportTab: state.supportTab, extensionPageKey: state.extensionPageKey,
  };
}

function withHistory(state: NavigationState, patch: Partial<NavSnapshot>): Partial<NavigationState> {
  const next = pickSnapshot({ ...state, ...patch });
  const key = primaryBucketKeyOf(next.page, next.extensionPageKey);
  return { ...next, historyState: pushHistorySnapshot(state.historyState, key, next) };
}

export function canGoBackInPage(state: Pick<NavigationState, "historyState" | "page" | "extensionPageKey">): boolean {
  return canStepHistory(state.historyState, primaryBucketKeyOf(state.page, state.extensionPageKey), -1);
}

export function canGoForwardInPage(state: Pick<NavigationState, "historyState" | "page" | "extensionPageKey">): boolean {
  return canStepHistory(state.historyState, primaryBucketKeyOf(state.page, state.extensionPageKey), 1);
}

export const useNavigationStore = create<NavigationState>((set) => {
  const page = restorePage();
  const initialSnapshot: NavSnapshot = {
    page,
    marketTab: page === "插件市场" && history.state?.market?.tab === "已安装" ? "已安装" : "全部插件",
    marketCategory: page === "插件市场" ? history.state?.market?.category ?? "all" : "all",
    marketDetail: page === "插件市场" ? history.state?.market?.detail ?? "" : "",
    supportTab: page === "通知与反馈" && history.state?.supportTab === "错误反馈" ? "错误反馈" : "通知",
    extensionPageKey: page === "扩展页面" ? history.state?.extensionPageKey ?? null : null,
    selected: history.state?.selected ?? "",
  };
  const initialBucketKey = primaryBucketKeyOf(initialSnapshot.page, initialSnapshot.extensionPageKey);
  const storedSettings = readWorkbenchSettingsFromStorage(localStorage);

  return {
    ...initialSnapshot,
    historyState: createHistoryState(initialSnapshot, initialBucketKey, {
      mode: storedSettings.historyMode, limit: storedSettings.historyLimit,
    }),
    marketQuery: "",
    scrollTops: {},
    setMarketQuery: (marketQuery) => set({ marketQuery }),
    setScrollTop: (bucketKey, top) => set((state) => ({ scrollTops: { ...state.scrollTops, [bucketKey]: top } })),
    selectMarketTab: (marketTab) => set((state) => withHistory(state, { marketTab, marketDetail: "" })),
    selectMarketCategory: (marketCategory) => set((state) => withHistory(state, { marketCategory, marketDetail: "" })),
    setMarketDetail: (marketDetail) => set((state) => withHistory(state, { marketDetail })),
    setSupportTab: (supportTab) => set((state) => withHistory(state, { supportTab })),
    openExtensionPage: (extensionPageKey) => set((state) => withHistory(state, { page: "扩展页面", extensionPageKey })),
    navigate: (nextPage) => {
      getAppConfig()?.onNavigate?.(nextPage);
      set((state) =>
        withHistory(state, {
          page: nextPage,
          selected: "",
          extensionPageKey: nextPage === "扩展页面" ? state.extensionPageKey : null,
          marketTab: nextPage === "插件市场" ? state.marketTab : "全部插件",
          marketCategory: nextPage === "插件市场" ? state.marketCategory : "all",
          marketDetail: nextPage === "插件市场" ? state.marketDetail : "",
        }),
      );
    },
    setPage: (nextPage) => set((state) => withHistory(state, { page: nextPage })),
    setSelected: (selected) => set((state) => withHistory(state, { selected })),
    syncDefaultPage: (nextPage) => set((state) => {
      const snap = { ...pickSnapshot(state), page: nextPage };
      const key = primaryBucketKeyOf(nextPage, snap.extensionPageKey);
      return { ...snap, historyState: createHistoryState(snap, key, { mode: state.historyState.mode, limit: state.historyState.limit }) };
    }),
    setHistoryMode: (mode) => set((state) => {
      localStorage.setItem(WORKBENCH_SETTING_DEFINITIONS.historyMode.storageKey, WORKBENCH_SETTING_DEFINITIONS.historyMode.writeStorage(mode));
      const current = pickSnapshot(state);
      const key = primaryBucketKeyOf(current.page, current.extensionPageKey);
      return { historyState: switchHistoryMode(state.historyState, mode, key, current) };
    }),
    setHistoryLimit: (rawLimit) => set((state) => {
      const limit = clampHistoryLimit(rawLimit);
      localStorage.setItem(WORKBENCH_SETTING_DEFINITIONS.historyLimit.storageKey, WORKBENCH_SETTING_DEFINITIONS.historyLimit.writeStorage(limit));
      return { historyState: applyHistoryLimit(state.historyState, limit) };
    }),
    goBack: () => set((state) => {
      const key = primaryBucketKeyOf(state.page, state.extensionPageKey);
      const result = stepHistory(state.historyState, key, -1);
      return result ? { ...result.next, historyState: result.state } : state;
    }),
    goForward: () => set((state) => {
      const key = primaryBucketKeyOf(state.page, state.extensionPageKey);
      const result = stepHistory(state.historyState, key, 1);
      return result ? { ...result.next, historyState: result.state } : state;
    }),
  };
});

useNavigationStore.subscribe(({ page, selected, marketDetail, marketTab, marketCategory, supportTab, extensionPageKey }) => {
  history.replaceState({
    ...history.state,
    page, selected,
    supportTab: page === "通知与反馈" ? supportTab : "通知",
    market: page === "插件市场" ? { detail: marketDetail, tab: marketTab, category: marketCategory } : undefined,
    extensionPageKey: page === "扩展页面" ? extensionPageKey : undefined,
  }, "");
});
