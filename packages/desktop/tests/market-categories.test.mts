import assert from "node:assert/strict";
import test from "node:test";
import { filterCategories, rankCategories, type CategoryItem } from "../src/renderer/features/plugins/categories.ts";

const manyCategories: CategoryItem[] = Array.from({ length: 12 }, (_, index) => ({
  kind: `cat-${index + 1}`,
  label: `分类 ${index + 1}`,
  keywords: index === 9 ? ["颜色", "浅色", "theme"] : [`alias-${index + 1}`],
}));

test("单级多分类按数量排序截断快捷条，0 数量分类沉底且支持关键词与别名查询", () => {
  const counts: Record<string, number> = {
    "cat-1": 2,
    "cat-2": 0,
    "cat-3": 5,
    "cat-4": 1,
    "cat-5": 0,
    "cat-6": 4,
    "cat-7": 3,
    "cat-8": 0,
    "cat-9": 0,
    "cat-10": 1,
    "cat-11": 0,
    "cat-12": 2,
  };

  const initial = rankCategories(manyCategories, counts, "all");
  assert.deepEqual(
    initial.quick.map(item => item.kind),
    ["cat-3", "cat-6", "cat-7", "cat-1"],
    "快捷条应优先展示有插件且数量靠前的前 4 个分类",
  );
  assert.deepEqual(
    initial.ordered.slice(0, 7).map(item => item.kind),
    ["cat-3", "cat-6", "cat-7", "cat-1", "cat-12", "cat-4", "cat-10"],
  );
  assert.ok(initial.ordered.slice(7).every(item => item.count === 0), "0 数量分类应沉底排列");

  const pinned = rankCategories(manyCategories, counts, "cat-10");
  assert.deepEqual(
    pinned.quick.map(item => item.kind),
    ["cat-3", "cat-6", "cat-7", "cat-1", "cat-10"],
    "选中非常驻分类时应补入快捷条以保持高亮可见",
  );

  const zeroPinned = rankCategories(manyCategories, counts, "cat-2");
  assert.ok(zeroPinned.quick.some(item => item.kind === "cat-2"));

  assert.equal(filterCategories(initial.ordered, 18, "")[0].kind, "all");
  assert.deepEqual(
    filterCategories(initial.ordered, 18, "颜色").map(item => item.kind),
    ["cat-10"],
    "应支持通过分类别名关键词检索",
  );
  assert.deepEqual(
    filterCategories(initial.ordered, 18, "cat-12").map(item => item.kind),
    ["cat-12"],
    "应支持通过分类标识检索",
  );
  assert.deepEqual(filterCategories(initial.ordered, 18, "不存在"), []);
});
