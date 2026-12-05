import assert from "node:assert/strict";
import { test } from "node:test";
import { bumpSemver, compareSemver, computeNextVersion, selectTargets } from "../release-npm.mts";
import {
  classifyCommit,
  formatPackageReleaseNotes,
  inferBumpFromCommits,
  insertIntoChangelog,
} from "../release-notes.mts";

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
  assert.deepEqual(selectTargets("changed").map((t) => t.key), ["sdk", "contract", "core"]);
});

test("release-notes 能按提交前缀推断版本号增量并生成分组 Changelog", () => {
  assert.equal(classifyCommit({ hash: "a1", subject: "fix(core): fix badge", body: "" }), "fix");
  assert.equal(classifyCommit({ hash: "a2", subject: "feat(sdk): add register", body: "" }), "feat");
  assert.equal(classifyCommit({ hash: "a3", subject: "feat!: drop old api", body: "" }), "breaking");
  assert.equal(
    classifyCommit({ hash: "a4", subject: "refactor: update bridge", body: "BREAKING CHANGE: removed legacy hook" }),
    "breaking",
  );

  assert.equal(inferBumpFromCommits([{ hash: "1", subject: "fix: typo", body: "" }]), "patch");
  assert.equal(
    inferBumpFromCommits([
      { hash: "1", subject: "fix: typo", body: "" },
      { hash: "2", subject: "feat: add cli", body: "" },
    ]),
    "minor",
  );
  assert.equal(
    inferBumpFromCommits([
      { hash: "1", subject: "feat: add cli", body: "" },
      { hash: "2", subject: "refactor!: change signature", body: "" },
    ]),
    "major",
  );

  const notes = formatPackageReleaseNotes(
    "@skyhro/workbench-plugin-sdk",
    "2.2.0",
    [
      { hash: "abc1234", subject: "feat: add workbench-register cli", body: "" },
      { hash: "def5678", subject: "fix: preserve sha256 bytes", body: "" },
    ],
    "2026-12-05",
  );
  assert.match(notes, /## @skyhro\/workbench-plugin-sdk@2\.2\.0 \(2026-12-05\)/);
  assert.match(notes, /### 新功能/);
  assert.match(notes, /- add workbench-register cli \(`abc1234`\)/);
  assert.match(notes, /### 问题修复/);
  assert.match(notes, /- preserve sha256 bytes \(`def5678`\)/);

  const first = insertIntoChangelog("", notes);
  const older = formatPackageReleaseNotes("@skyhro/workbench-core", "0.1.0", [], "2026-12-04");
  const merged = insertIntoChangelog(first, older);
  assert.ok(merged.indexOf("@skyhro/workbench-core@0.1.0") < merged.indexOf("@skyhro/workbench-plugin-sdk@2.2.0"));
  assert.equal(insertIntoChangelog(merged, older), merged);
});
