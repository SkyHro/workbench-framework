import assert from "node:assert/strict";
import test from "node:test";
import {
  computeListScrollTop,
  computeSelectWidth,
  filterSelectOptions,
  findTypeaheadIndex,
  moveOptionIndex,
  shouldPreventLabelClick,
  type SelectOption,
} from "../src/renderer/components/select-model.ts";

const sampleOptions: SelectOption[] = [
  { value: "", label: "请选择条目" },
  {
    value: "inst-1",
    label: "web-dev-pipeline",
    description: "共享目录 · /Users/a1/.agents/skills/web-dev-pipeline",
    keywords: ["frontend", "闭环"],
  },
  {
    value: "inst-2",
    label: "webapp-testing",
    description: "Codex · /Users/a1/.codex/skills/webapp-testing",
    disabled: true,
  },
  {
    value: "inst-3",
    label: "tradeoff",
    description: "共享目录 · /Users/a1/.agents/skills/tradeoff",
  },
];

test("filterSelectOptions 按名称、路径描述与关键词不区分大小写过滤", () => {
  assert.equal(filterSelectOptions(sampleOptions, "   ").length, 4);
  assert.deepEqual(
    filterSelectOptions(sampleOptions, "WEB-DEV").map(o => o.value),
    ["inst-1"],
  );
  assert.deepEqual(
    filterSelectOptions(sampleOptions, ".codex/skills").map(o => o.value),
    ["inst-2"],
  );
  assert.deepEqual(
    filterSelectOptions(sampleOptions, "闭环").map(o => o.value),
    ["inst-1"],
  );
  assert.deepEqual(filterSelectOptions(sampleOptions, "not-found"), []);
});

test("moveOptionIndex 跳过禁用项并循环导航", () => {
  assert.equal(moveOptionIndex(sampleOptions, 1, 1), 3, "向下应跳过禁用的 inst-2");
  assert.equal(moveOptionIndex(sampleOptions, 3, 1), 0, "末尾向下应循环回首项");
  assert.equal(moveOptionIndex(sampleOptions, 0, -1), 3, "首项向上应循环到末尾");
  assert.equal(moveOptionIndex(sampleOptions, 3, -1), 1, "向上应跳过禁用的 inst-2");
  assert.equal(moveOptionIndex([], 0, 1), -1);
  assert.equal(moveOptionIndex([{ value: "x", label: "x", disabled: true }], 0, 1), -1);
});

test("findTypeaheadIndex 从当前索引后循环匹配可用选项", () => {
  assert.equal(findTypeaheadIndex(sampleOptions, "tr", 0), 3);
  assert.equal(findTypeaheadIndex(sampleOptions, "web", 1), -1, "应跳过禁用的 webapp-testing");
  assert.equal(findTypeaheadIndex(sampleOptions, "web", 3), 1, "应循环回到匹配项 inst-1");
});

test("computeSelectWidth 严格对齐触发器宽度并受视口安全边距约束", () => {
  assert.equal(computeSelectWidth(420, 1200), 420);
  assert.equal(computeSelectWidth(1300, 1024), 1008);
  assert.equal(computeSelectWidth(0, 800), 0);
});

test("shouldPreventLabelClick 仅允许下拉按钮自身触发弹窗，阻止外层 label 文本区触发", () => {
  const valueSpan = { parentElement: null as unknown };
  const trigger = {
    contains(target: unknown) {
      return target === trigger || target === valueSpan;
    },
  };
  const labelNode = {};
  assert.equal(shouldPreventLabelClick(trigger, labelNode), true, "点击 label 文本或空白区应阻止触发弹窗");
  assert.equal(shouldPreventLabelClick(trigger, null), true);
  assert.equal(shouldPreventLabelClick(trigger, trigger), false, "点击下拉触发按钮自身应允许打开弹窗");
  assert.equal(shouldPreventLabelClick(trigger, valueSpan), false, "点击触发按钮内部文字或箭头应允许打开弹窗");
});

test("computeListScrollTop 在打开时将选中项居中定位，并在键盘导航时按最近边缘滚动", () => {
  assert.equal(
    computeListScrollTop({ listClientHeight: 200, listScrollTop: 0, itemOffsetTop: 500, itemOffsetHeight: 40 }, "center"),
    420,
    "打开列表时应直接将选中项定位到可视区中央",
  );
  assert.equal(
    computeListScrollTop({ listClientHeight: 200, listScrollTop: 0, itemOffsetTop: 30, itemOffsetHeight: 40 }, "center"),
    0,
    "靠前选项居中计算为负值时应钳制为 0",
  );
  assert.equal(
    computeListScrollTop({ listClientHeight: 200, listScrollTop: 100, itemOffsetTop: 140, itemOffsetHeight: 40 }, "nearest"),
    100,
    "已在可视区内的选项在 nearest 模式下不滚动",
  );
  assert.equal(
    computeListScrollTop({ listClientHeight: 200, listScrollTop: 100, itemOffsetTop: 280, itemOffsetHeight: 40 }, "nearest"),
    120,
    "超出底部的选项在 nearest 模式下滚动至底部对齐",
  );
});
