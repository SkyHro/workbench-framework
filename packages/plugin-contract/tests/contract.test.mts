import assert from "node:assert/strict";
import test from "node:test";
import * as sdk from "@skyhro/workbench-plugin-sdk";
import { parseIndex, parsePackage } from "@skyhro/workbench-plugin-contract";

const base = {
  apiVersion: 2 as const,
  engines: { workbench: ">=0.1.0 <0.2.0" },
  kind: "extension" as const,
  trial: false as const,
  id: "team.inspector",
  version: "1.0.0",
  name: "工作区检查",
  publisher: "团队工具组",
  description: "扩展检查面板与独立页面",
  contributions: [{ id: "page", slot: "workbench.page", type: "panel", title: "工作台扩展" }],
  source: "function activate() { return 'ok'; }",
};

test("API 2 支持通用槽位、host 权限、settings 及 2 MiB 上限，且拒绝无效声明", () => {
  const hostPkg = sdk.validatePlugin({
    ...base,
    runtime: "host",
    permissions: [{ kind: "fs.read", reason: "读取本地配置" }, { kind: "process.exec", scope: "lint" }],
    settings: [
      { id: "threshold", label: "阈值", type: "number", defaultValue: 0.8 },
      { id: "mode", label: "模式", type: "select", options: ["fast", "deep"], defaultValue: "fast" },
    ],
    source: "export async function activate() { return 'ok'; }" + " ".repeat(200_000),
  });
  assert.equal(hostPkg.runtime, "host");
  assert.equal(hostPkg.permissions?.length, 2);
  assert.equal(hostPkg.settings?.length, 2);
  assert.throws(() => sdk.validatePlugin({ ...base, permissions: [{ kind: "fs.read" }] }), /权限|runtime/);
  assert.throws(() => sdk.validatePlugin({ ...base, runtime: "host", permissions: [{ kind: "sudo" }] }), /权限/);
  assert.throws(() => sdk.validatePlugin({ ...base, contributions: [{ id: "x", slot: "bad.slot", type: "panel", title: "X" }] }), /扩展点/);
  assert.throws(() => sdk.validatePlugin({ ...base, source: "x".repeat(2 * 1024 * 1024) }), /2 MiB/);
});

test("StructuredView 校验 8 类白名单积木并拒绝未知积木或嵌套超限", () => {
  const view = {
    kind: "structured" as const,
    blocks: [
      { kind: "metric", label: "通过率", value: "92%", tone: "ok" },
      { kind: "badge", text: "WARN", tone: "warn" },
      { kind: "keyValue", items: [{ key: "入口", value: "README.md" }] },
      { kind: "table", columns: ["文件", "状态"], rows: [["README.md", "正常"]] },
      { kind: "markdown", content: "## 摘要\n\n- 正常" },
      { kind: "actions", items: [{ id: "save", label: "确认动作", primary: true }] },
      { kind: "form", id: "filter", submitLabel: "筛选", fields: [{ id: "q", label: "关键词", type: "string" }] },
      { kind: "section", title: "详情", blocks: [{ kind: "badge", text: "OK", tone: "ok" }] },
    ],
  };
  assert.equal((sdk as any).validateStructuredView(view).blocks.length, 8);
  assert.throws(() => (sdk as any).validateStructuredView({ kind: "structured", blocks: [{ kind: "iframe" }] }), /积木/);
});

test("plugin-contract 支持 appearance.style 及权限索引元数据", () => {
  const cleanStyle = parsePackage({
    id: "team.clean", name: "极简风格", description: "清晰风格", publisher: "团队", version: "1.0.0",
    apiVersion: 3, kind: "appearance.style", trial: false, preset: "clean",
    tokens: { radius: 8, borderWidth: 1, spacing: "compact", fontPreset: "system" },
  });
  assert.equal(cleanStyle.kind, "appearance.style");
  const idx = parseIndex({
    schemaVersion: 1,
    plugins: [{
      apiVersion: 2, kind: "extension", trial: false, id: "team.inspector", version: "1.0.0",
      name: "工作区检查", publisher: "团队工具组", description: "检查",
      runtime: "host", permissions: [{ kind: "process.exec", scope: "lint" }],
      contributions: [{ id: "page", slot: "workbench.page", type: "panel", title: "工作台扩展" }],
      sha256: "a".repeat(64),
    }],
  });
  assert.equal((idx[0] as any).runtime, "host");
  assert.equal((idx[0] as any).permissions?.length, 1);
});

test("plugin-contract 支持 i18n.locale 多语种语言包及校验异常", () => {
  const localePack = parsePackage({
    id: "team.locales",
    name: "团队语言包",
    description: "包含英文与繁中两种界面语言。",
    publisher: "团队",
    version: "1.0.0",
    apiVersion: 4,
    kind: "i18n.locale",
    trial: true,
    selected: "en-US",
    locales: [
      {
        locale: "en-US",
        label: "English (US)",
        arcoLocale: "en-US",
        dir: "ltr",
        messages: { "app.title": "Workbench" },
      },
      {
        locale: "zh-TW",
        label: "繁體中文",
        arcoLocale: "zh-TW",
        dir: "ltr",
        messages: { "app.title": "桌面工作台" },
      },
    ],
  });
  assert.equal(localePack.kind, "i18n.locale");
  assert.equal(localePack.locales.length, 2);
  assert.equal(localePack.selected, "en-US");

  assert.throws(() => parsePackage({
    id: "team.bad", name: "Bad", description: "Bad", publisher: "团队", version: "1.0.0",
    apiVersion: 4, kind: "i18n.locale", trial: true,
    locales: [
      { locale: "en-US", label: "English", messages: {} },
      { locale: "en-US", label: "Duplicate", messages: {} },
    ],
  }), /重复|语种/);

  const idx = parseIndex({
    schemaVersion: 1,
    plugins: [{
      id: "team.locales", name: "团队语言包", description: "双语", publisher: "团队",
      version: "1.0.0", apiVersion: 4, kind: "i18n.locale", trial: true,
      sha256: "b".repeat(64),
    }],
  });
  assert.equal(idx.length, 1);
  assert.equal(idx[0].kind, "i18n.locale");
  assert.equal(idx[0].apiVersion, 4);
});
