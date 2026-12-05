import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { createRequire } from "node:module";
import { formatIpcError, normalizeExternalUrl } from "../src/shared/support.ts";
const { SupportStore } = createRequire(import.meta.url)("../dist/cjs/main/support/store") as typeof import("../src/main/support/store");

test("公告刷新保留已读；同一诊断错误只记录一次且剔除原始数据", () => {
  const db = new DatabaseSync(":memory:");
  const store = new SupportStore(db, "0.1.1");
  const feed = [{id:"maintenance", title:"维护", body:"保存工作", published:"2026-11-21T08:00:00Z"}];
  store.receive(feed);
  store.markRead(["maintenance"]);
  store.receive(feed);
  assert.equal(store.snapshot().notices[0].unread, false);
  assert.throws(() => store.receive([...feed, {}]));
  const failure = new Error("token=secret /Users/alice/private");
  store.capture("操作失败", "workspaceAction", failure, "op-1");
  store.capture("操作失败", "workspaceAction", failure, "op-1");
  const {reports} = store.snapshot();
  assert.equal(reports.length, 1);
  assert.doesNotMatch(JSON.stringify(reports), /secret|alice|op-1|\.mts/);
  assert.equal(reports[0].version, "0.1.1");
});

test("Issue 草稿仅发往工作台仓库，重试复用已建立的 Issue", async () => {
  const {createIssue, issueDraft} = createRequire(import.meta.url)("../dist/cjs/main/support/issues") as typeof import("../src/main/support/issues");
  const store = new SupportStore(new DatabaseSync(":memory:"), "1.0.0");
  store.capture("页面运行错误", "error", "Error: TOKEN\n    at /Users/me/file.js:10:5");
  const [report] = store.snapshot().reports;
  const url = new URL(issueDraft(report));
  assert.equal(url.origin + url.pathname, "https://github.com/SkyHro/workbench-framework/issues/new");
  const body = url.searchParams.get("body")!;
  assert.match(body, /10:5/);
  assert.doesNotMatch(body, /TOKEN|Users|file.js/);
  assert.equal(await createIssue(report, async args => {
    assert.equal(args[1], "list");
    return JSON.stringify([{number: 8, body}]);
  }), 8);
  await assert.rejects(createIssue(report, async args => args[1] === "list" ? "[]" : "https://example.org/issues/1"));
});

test("公告源返回 404 时静默保留本机公告，内容异常或服务失败返回失败标记而不抛错", async (t) => {
  const { refreshNotices } = createRequire(import.meta.url)("../dist/cjs/main/support/sync") as typeof import("../src/main/support/sync");
  const store = new SupportStore(new DatabaseSync(":memory:"), "0.1.1");
  const feed = [{ id: "maintenance", title: "维护", body: "保存工作", published: "2026-11-21T08:00:00Z" }];
  store.receive(feed);

  let status = 404;
  let body = "";
  const mockFetch = t.mock.method(globalThis, "fetch", async () => new Response(body, { status }));
  t.after(() => mockFetch.mock.restore());

  assert.deepEqual(await refreshNotices(store), { ok: true, latest: null });
  assert.equal(store.snapshot().notices.length, 1);

  status = 200;
  body = "invalid";
  assert.deepEqual(await refreshNotices(store), { ok: false });
  assert.equal(store.snapshot().notices.length, 1);

  status = 500;
  assert.deepEqual(await refreshNotices(store), { ok: false });
});

test("normalizeExternalUrl 与 formatIpcError 校验外链协议并清洗 Electron IPC 错误提示", () => {
  assert.equal(normalizeExternalUrl(" https://example.com/guide?x=1#top "), "https://example.com/guide?x=1#top");
  assert.throws(() => normalizeExternalUrl(""), /外链地址无效/);
  assert.throws(() => normalizeExternalUrl("not a url"), /外链地址格式无效/);
  assert.throws(() => normalizeExternalUrl("file:///etc/passwd"), /仅支持打开 http 或 https 外链/);
  assert.throws(() => normalizeExternalUrl("javascript:alert(1)"), /仅支持打开 http 或 https 外链/);

  assert.equal(
    formatIpcError(new Error("Error invoking remote method 'desk:openExternalUrl': Error: 仅支持打开 http 或 https 外链")),
    "仅支持打开 http 或 https 外链",
  );
  assert.match(
    formatIpcError(new Error("Error invoking remote method 'desk:openExternalUrl': Error: No handler registered for 'desk:openExternalUrl'")),
    /重启应用/,
  );
});
