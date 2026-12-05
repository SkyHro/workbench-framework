import assert from "node:assert/strict";
import { test } from "node:test";
import { hasSecondaryMenu, primaryBucketKeyOf, setRegisteredNavMeta } from "../src/renderer/app/navigation-meta.ts";

setRegisteredNavMeta([
  { id: "工作台", defaultPage: "工作区概览", subpages: [{ id: "工作区概览" }, { id: "示例列表" }] },
]);
import {
  canStepHistory,
  createHistoryState,
  pushHistorySnapshot,
  setHistoryLimit,
  stepHistory,
  switchHistoryMode,
  type NavSnapshot,
} from "../src/renderer/app/navigation-history.ts";

function makeSnap(patch: Partial<NavSnapshot>): NavSnapshot {
  return {
    page: "工作区概览",
    selected: "",
    marketTab: "全部插件",
    marketCategory: "all",
    marketDetail: "",
    supportTab: "通知",
    extensionPageKey: null,
    ...patch,
  };
}

test("hasSecondaryMenu 对工作台、插件市场、通知与反馈返回 true，扩展页面自动收起禁用", () => {
  assert.equal(hasSecondaryMenu("工作区概览"), true);
  assert.equal(hasSecondaryMenu("示例列表"), true);
  assert.equal(hasSecondaryMenu("插件市场"), true);
  assert.equal(hasSecondaryMenu("通知与反馈"), true);
  assert.equal(hasSecondaryMenu("扩展页面"), false);
});

test("默认 global 模式下跨一级页面与页内状态共用统一历史栈", () => {
  const s1 = makeSnap({ page: "工作区概览" });
  const s2 = makeSnap({ page: "示例列表" });
  const s3 = makeSnap({ page: "插件市场", marketTab: "全部插件" });
  const s4 = makeSnap({ page: "插件市场", marketTab: "已安装" });

  let state = createHistoryState(s1, primaryBucketKeyOf(s1.page), { mode: "global", limit: 50 });
  state = pushHistorySnapshot(state, primaryBucketKeyOf(s2.page), s2);
  state = pushHistorySnapshot(state, primaryBucketKeyOf(s3.page), s3);
  state = pushHistorySnapshot(state, primaryBucketKeyOf(s4.page), s4);

  assert.equal(state.mode, "global");
  assert.equal(canStepHistory(state, primaryBucketKeyOf("插件市场"), -1), true);

  const step1 = stepHistory(state, primaryBucketKeyOf("插件市场"), -1);
  assert.ok(step1);
  assert.equal(step1.next.marketTab, "全部插件");
  state = step1.state;

  const step2 = stepHistory(state, primaryBucketKeyOf("插件市场"), -1);
  assert.ok(step2);
  assert.equal(step2.next.page, "示例列表");
  state = step2.state;

  const step3 = stepHistory(state, primaryBucketKeyOf("示例列表"), -1);
  assert.ok(step3);
  assert.equal(step3.next.page, "工作区概览");
  state = step3.state;
  assert.equal(canStepHistory(state, primaryBucketKeyOf("工作区概览"), -1), false);
  assert.equal(canStepHistory(state, primaryBucketKeyOf("工作区概览"), 1), true);
});

test("per-page 模式下各一级页面拥有独立的前进后退历史栈", () => {
  const s1 = makeSnap({ page: "工作区概览" });
  const s2 = makeSnap({ page: "示例列表" });
  const s3 = makeSnap({ page: "插件市场", marketTab: "全部插件" });
  const s4 = makeSnap({ page: "插件市场", marketTab: "已安装" });

  let state = createHistoryState(s1, primaryBucketKeyOf(s1.page), { mode: "per-page", limit: 50 });
  state = pushHistorySnapshot(state, primaryBucketKeyOf(s2.page), s2);
  state = pushHistorySnapshot(state, primaryBucketKeyOf(s3.page), s3);
  state = pushHistorySnapshot(state, primaryBucketKeyOf(s4.page), s4);

  assert.equal(canStepHistory(state, primaryBucketKeyOf("示例列表"), -1), true);
  assert.equal(canStepHistory(state, primaryBucketKeyOf("插件市场"), -1), true);
  assert.equal(canStepHistory(state, primaryBucketKeyOf("通知与反馈"), -1), false);

  const backMarket = stepHistory(state, primaryBucketKeyOf("插件市场"), -1);
  assert.ok(backMarket);
  assert.equal(backMarket.next.marketTab, "全部插件");
});

test("switchHistoryMode 与 setHistoryLimit 正确重置和裁剪历史栈", () => {
  const s1 = makeSnap({ page: "工作区概览" });
  const s2 = makeSnap({ page: "示例列表", selected: "item-1" });
  let state = createHistoryState(s1, primaryBucketKeyOf(s1.page), { mode: "global", limit: 20 });
  state = pushHistorySnapshot(state, primaryBucketKeyOf(s2.page), s2);
  assert.equal(canStepHistory(state, primaryBucketKeyOf(s2.page), -1), true);

  state = switchHistoryMode(state, "per-page", primaryBucketKeyOf(s2.page), s2);
  assert.equal(state.mode, "per-page");
  assert.equal(canStepHistory(state, primaryBucketKeyOf(s2.page), -1), false);

  for (let i = 1; i <= 15; i++) {
    state = pushHistorySnapshot(state, primaryBucketKeyOf("工作区概览"), makeSnap({ page: "示例列表", selected: String(i) }));
  }
  state = setHistoryLimit(state, 10);
  assert.equal(state.limit, 10);
  assert.equal(state.buckets[primaryBucketKeyOf("工作区概览")]!.items.length, 10);
});
