import type { HistoryMode } from "../../shared/workbench-settings";
import type { MarketCategory } from "../features/plugins/PluginIdentity";
import type { Page } from "./navigation-meta";

export type MarketTab = "已安装" | "全部插件";
export type SupportTab = "通知" | "错误反馈";

export interface NavSnapshot {
  page: Page;
  selected: string;
  marketTab: MarketTab;
  marketCategory: MarketCategory;
  marketDetail: string;
  supportTab: SupportTab;
  extensionPageKey: string | null;
}

export interface BucketStack {
  items: NavSnapshot[];
  index: number;
}

export type HistoryBuckets = Record<string, BucketStack>;

export interface HistoryState {
  mode: HistoryMode;
  limit: number;
  global: BucketStack;
  buckets: HistoryBuckets;
}

const DEFAULT_LIMIT = 50;
const MIN_LIMIT = 10;
const MAX_LIMIT = 200;

function normalizeLimit(limit: number): number {
  if (!Number.isFinite(limit)) return DEFAULT_LIMIT;
  return Math.min(MAX_LIMIT, Math.max(MIN_LIMIT, Math.round(limit)));
}

export function isSameSnapshot(a: NavSnapshot, b: NavSnapshot): boolean {
  return (
    a.page === b.page &&
    a.selected === b.selected &&
    a.marketTab === b.marketTab &&
    a.marketCategory === b.marketCategory &&
    a.marketDetail === b.marketDetail &&
    a.supportTab === b.supportTab &&
    a.extensionPageKey === b.extensionPageKey
  );
}

function trimStack(stack: BucketStack, limit: number): BucketStack {
  if (stack.items.length <= limit) return stack;
  const dropCount = stack.items.length - limit;
  const items = stack.items.slice(dropCount);
  const index = Math.max(0, Math.min(items.length - 1, stack.index - dropCount));
  return { items, index };
}

function pushStackSnapshot(stack: BucketStack | undefined, snapshot: NavSnapshot, limit: number): BucketStack {
  if (!stack || !stack.items.length) {
    return { items: [snapshot], index: 0 };
  }
  const active = stack.items[stack.index];
  if (active && isSameSnapshot(active, snapshot)) return stack;
  const trimmed = stack.items.slice(0, stack.index + 1);
  trimmed.push(snapshot);
  return trimStack({ items: trimmed, index: trimmed.length - 1 }, limit);
}

function stepStack(stack: BucketStack | undefined, delta: -1 | 1): { stack: BucketStack; next: NavSnapshot } | null {
  if (!stack) return null;
  const targetIndex = stack.index + delta;
  if (targetIndex < 0 || targetIndex >= stack.items.length) return null;
  const next = stack.items[targetIndex];
  if (!next) return null;
  return { stack: { ...stack, index: targetIndex }, next };
}

function canStepStack(stack: BucketStack | undefined, delta: -1 | 1): boolean {
  if (!stack) return false;
  const target = stack.index + delta;
  return target >= 0 && target < stack.items.length;
}

export function createHistoryState(
  initialSnapshot: NavSnapshot,
  initialBucketKey: string,
  options?: { mode?: HistoryMode; limit?: number },
): HistoryState {
  const mode: HistoryMode = options?.mode === "per-page" ? "per-page" : "global";
  const limit = normalizeLimit(options?.limit ?? DEFAULT_LIMIT);
  const initialStack: BucketStack = { items: [initialSnapshot], index: 0 };
  return { mode, limit, global: initialStack, buckets: { [initialBucketKey]: initialStack } };
}

export function pushHistorySnapshot(state: HistoryState, bucketKey: string, snapshot: NavSnapshot): HistoryState {
  if (state.mode === "global") {
    const nextGlobal = pushStackSnapshot(state.global, snapshot, state.limit);
    return nextGlobal === state.global ? state : { ...state, global: nextGlobal };
  }
  const current = state.buckets[bucketKey];
  const nextBucket = pushStackSnapshot(current, snapshot, state.limit);
  if (nextBucket === current) return state;
  return { ...state, buckets: { ...state.buckets, [bucketKey]: nextBucket } };
}

export function stepHistory(
  state: HistoryState,
  bucketKey: string,
  delta: -1 | 1,
): { state: HistoryState; next: NavSnapshot } | null {
  if (state.mode === "global") {
    const stepped = stepStack(state.global, delta);
    return stepped ? { state: { ...state, global: stepped.stack }, next: stepped.next } : null;
  }
  const stepped = stepStack(state.buckets[bucketKey], delta);
  if (!stepped) return null;
  return {
    state: { ...state, buckets: { ...state.buckets, [bucketKey]: stepped.stack } },
    next: stepped.next,
  };
}

export function canStepHistory(state: HistoryState, bucketKey: string, delta: -1 | 1): boolean {
  if (state.mode === "global") return canStepStack(state.global, delta);
  return canStepStack(state.buckets[bucketKey], delta);
}

export function switchHistoryMode(
  state: HistoryState,
  mode: HistoryMode,
  bucketKey: string,
  currentSnapshot: NavSnapshot,
): HistoryState {
  if (state.mode === mode) return state;
  const resetStack: BucketStack = { items: [currentSnapshot], index: 0 };
  if (mode === "global") {
    return { ...state, mode, global: resetStack };
  }
  return { ...state, mode, buckets: { [bucketKey]: resetStack } };
}

export function setHistoryLimit(state: HistoryState, rawLimit: number): HistoryState {
  const limit = normalizeLimit(rawLimit);
  const nextBuckets: HistoryBuckets = {};
  for (const [key, stack] of Object.entries(state.buckets)) {
    nextBuckets[key] = trimStack(stack, limit);
  }
  return {
    ...state,
    limit,
    global: trimStack(state.global, limit),
    buckets: nextBuckets,
  };
}
