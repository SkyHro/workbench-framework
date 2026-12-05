import assert from "node:assert/strict";
import { test } from "node:test";
import { bumpSemver, compareSemver, computeNextVersion, selectTargets } from "../release-npm.mts";

test("release-npm 支持语义化版本自增、远端对标递增与依赖拓扑排序", () => {
  assert.equal(compareSemver("0.2.0", "0.1.9") > 0, true);
  assert.equal(compareSemver("1.0.0", "1.0.0"), 0);
  assert.equal(bumpSemver("0.1.9", "patch"), "0.1.10");
  assert.equal(bumpSemver("0.1.9", "minor"), "0.2.0");
  assert.equal(bumpSemver("0.1.9", "major"), "1.0.0");

  // 首次发版（npm 尚未收录）保持当前版本
  assert.equal(computeNextVersion("0.1.0", null, "patch"), "0.1.0");
  // npm 已存在相同或更高版本时自动自增
  assert.equal(computeNextVersion("0.1.0", "0.1.0", "patch"), "0.1.1");
  assert.equal(computeNextVersion("0.1.0", "0.1.4", "minor"), "0.2.0");
  // 本地手动升级了更高版本号则以本地为准
  assert.equal(computeNextVersion("0.3.0", "0.1.4", "patch"), "0.3.0");

  // 选择 core 时自动包含其上游 contract 依赖并保持正确拓扑顺序
  assert.deepEqual(selectTargets("core").map((t) => t.key), ["contract", "core"]);
  assert.deepEqual(selectTargets("all").map((t) => t.key), ["sdk", "contract", "core"]);
});
