import assert from "node:assert/strict";
import test from "node:test";
import {
  buttonVariantClass,
  partitionActions,
  sketchButtonPaths,
} from "../src/renderer/components/action-bar-model.ts";

test("buttonVariantClass 按按钮语义返回统一样式类", () => {
  assert.equal(buttonVariantClass("secondary"), "ui-btn ui-btn-secondary");
  assert.equal(buttonVariantClass("danger"), "ui-btn ui-btn-danger");
  assert.equal(buttonVariantClass("primary"), "ui-btn ui-btn-primary");
  assert.equal(buttonVariantClass("danger", "remove-role"), "ui-btn ui-btn-danger remove-role");
});

test("partitionActions 将次要与危险按钮分入左侧，主操作按钮归入右侧并保留相对顺序", () => {
  const result = partitionActions([
    { id: "save", variant: "primary" },
    { id: "cancel", variant: "secondary" },
    { id: "delete", variant: "danger" },
    { id: "preview" },
  ]);
  assert.deepEqual(result.left.map(item => item.id), ["cancel", "delete", "preview"]);
  assert.deepEqual(result.right.map(item => item.id), ["save"]);
});

test("sketchButtonPaths 为描边按钮提供双线轮廓路径、为主按钮提供实心墨块路径", () => {
  const secondary = sketchButtonPaths("secondary");
  const danger = sketchButtonPaths("danger");
  const primary = sketchButtonPaths("primary");
  assert.equal(secondary.strokes.length, 2, "secondary 应包含双线手绘描边");
  assert.equal(danger.strokes.length, 2, "danger 应包含双线手绘描边");
  assert.ok(primary.fillPath.length > 0, "primary 应包含实心墨块填充路径");
  assert.equal(primary.strokes.length, 1);
});
