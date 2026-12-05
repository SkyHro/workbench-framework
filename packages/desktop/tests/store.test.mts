import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

const require = createRequire(import.meta.url);
const { migrateDatabase } = require("../dist/main/migrations.js") as typeof import("../src/main/migrations");
const { WorkspaceStore } = require("../dist/main/workspace-store.js") as typeof import("../src/main/workspace-store");

test("WorkspaceStore 初始化预置示例条目并支持增删查", () => {
  const db = new DatabaseSync(":memory:");
  migrateDatabase(db);
  const store = new WorkspaceStore(db);
  const initial = store.listItems();
  assert.equal(initial.length, 3);

  const created = store.createItem({
    name: "自定义条目",
    category: "插件",
    description: "验证持久化",
    tags: ["a", "b"],
  });
  assert.equal(store.findItem(created.id)?.name, "自定义条目");
  assert.deepEqual(store.findItem(created.id)?.tags, ["a", "b"]);
  assert.equal(store.listItems().length, 4);

  store.deleteItem(created.id);
  assert.equal(store.findItem(created.id), undefined);
  assert.equal(store.listItems().length, 3);

  assert.throws(() => store.createItem({ name: "   " }), /条目名称/);
});
