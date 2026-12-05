import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import type { LocalePack, Manifest } from "@skyhro/workbench-plugin-contract";
import { serve } from "@skyhro/workbench-market/server";

const require = createRequire(import.meta.url);
const {
  BUILTIN_LOCALE,
  applyLocalePackToI18n,
  createWorkbenchI18n,
  formatLocaleChoiceValue,
  parseLocaleChoiceValue,
  zhCNMessages,
} = require("../dist/cjs/shared/i18n/index.js") as typeof import("../src/shared/i18n/index");
const { getMainLocale, setMainPreviewLocale, syncMainInstalledLocale, tMain } =
  require("../dist/cjs/main/i18n.js") as typeof import("../src/main/i18n");
const { PluginRegistry } = require("../dist/cjs/main/plugins") as typeof import("../src/main/plugins");
const localePackJson = require("../../market/assets/plugins/workbench.locales-1.0.0.json") as LocalePack;

function asLocalePack(plugin: Manifest | null): LocalePack {
  assert.ok(plugin?.kind === "i18n.locale");
  return plugin;
}

test("createWorkbenchI18n 默认使用 zh-CN、支持 {key} 插值并在缺键时回退到 zh-CN", async () => {
  const i18n = await createWorkbenchI18n();
  assert.equal(i18n.language, BUILTIN_LOCALE);
  assert.equal(i18n.t("app.title"), "桌面工作台");
  assert.equal(i18n.t("plugins.details.versionLine", { category: "主题配色", version: "2.0.0" }), "主题配色 · v2.0.0");

  const pack: LocalePack = {
    id: "team.partial",
    name: "Partial Pack",
    description: "Partial",
    publisher: "Team",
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
        messages: {
          "app.title": "Workbench",
        },
      },
    ],
  };

  await applyLocalePackToI18n(i18n, pack);
  assert.equal(i18n.language, "en-US");
  assert.equal(i18n.t("app.title"), "Workbench");
  assert.equal(i18n.t("plugins.details.versionLine", { category: "Locale Pack", version: "1.0.0" }), "Locale Pack · v1.0.0");

  await applyLocalePackToI18n(i18n, null);
  assert.equal(i18n.language, BUILTIN_LOCALE);
  assert.equal(i18n.t("app.title"), "桌面工作台");
});

test("formatLocaleChoiceValue 与 parseLocaleChoiceValue 双向解析内置与插件语种", () => {
  assert.deepEqual(parseLocaleChoiceValue(BUILTIN_LOCALE), { kind: "builtin" });
  const encoded = formatLocaleChoiceValue("workbench.locales", "ja-JP");
  assert.equal(encoded, "workbench.locales::ja-JP");
  assert.deepEqual(parseLocaleChoiceValue(encoded), {
    kind: "plugin",
    pluginId: "workbench.locales",
    locale: "ja-JP",
  });
});

test("PluginRegistry 支持 i18n.locale 试用、安装、切换变体、互斥启用与停用", async (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const { server, url } = await serve();
  t.after(() => server.close());
  const original = process.env.WORKBENCH_MARKET_URL;
  process.env.WORKBENCH_MARKET_URL = url;
  t.after(() => {
    if (original) process.env.WORKBENCH_MARKET_URL = original;
    else delete process.env.WORKBENCH_MARKET_URL;
  });

  const registry = new PluginRegistry(db);
  const preview = await registry.preview("workbench.locales");
  assert.ok(preview?.kind === "i18n.locale");
  assert.deepEqual(
    preview.locales.map((item) => item.locale),
    ["en-US", "zh-TW", "ja-JP"],
  );

  await registry.change("workbench.locales", "install", "ja-JP");
  const installed = asLocalePack(registry.list().find((item) => item.manifest.id === "workbench.locales")!.installed);
  assert.equal(installed.selected, "ja-JP");

  await registry.change("workbench.locales", "select", "zh-TW");
  assert.equal(
    asLocalePack(registry.list().find((item) => item.manifest.id === "workbench.locales")!.installed).selected,
    "zh-TW",
  );

  registry.import({
    id: "community.fr",
    name: "French Pack",
    description: "French",
    publisher: "Community",
    version: "1.0.0",
    apiVersion: 4,
    kind: "i18n.locale",
    trial: true,
    locales: [{ locale: "fr-FR", label: "Français", messages: { "app.title": "Atelier" } }],
  });
  await registry.change("community.fr", "install");
  const officialRow = registry.list().find((item) => item.manifest.id === "workbench.locales")!;
  const communityRow = registry.list().find((item) => item.manifest.id === "community.fr")!;
  assert.equal(officialRow.enabled, false);
  assert.equal(communityRow.enabled, true);

  await registry.change("workbench.locales", "enable", "en-US");
  const officialAfter = registry.list().find((item) => item.manifest.id === "workbench.locales")!;
  const communityAfter = registry.list().find((item) => item.manifest.id === "community.fr")!;
  assert.equal(officialAfter.enabled, true);
  assert.equal(asLocalePack(officialAfter.installed).selected, "en-US");
  assert.equal(communityAfter.enabled, false);
});

test("workbench.locales-1.0.0.json 与内置 zhCNMessages 保持 100% 词条键与占位符一致", () => {
  const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  const baseKeys = Object.keys(zhCNMessages).sort();
  assert.ok(baseKeys.length > 200);
  for (const variant of localePackJson.locales) {
    const variantKeys = Object.keys(variant.messages).sort();
    assert.deepEqual(variantKeys, baseKeys, `${variant.locale} 词条键集合与 zhCNMessages 不一致`);
    for (const key of baseKeys) {
      const value = variant.messages[key];
      assert.equal(typeof value, "string", `${variant.locale} 词条 ${key} 必须为字符串`);
      assert.ok(value.length > 0, `${variant.locale} 词条 ${key} 不能为空`);
      assert.deepEqual(
        placeholders(value),
        placeholders(zhCNMessages[key as keyof typeof zhCNMessages]),
        `${variant.locale} 词条 ${key} 占位符不匹配`,
      );
    }
  }
});

test("main/i18n 支持安装态与预览态切换，并在清除或缺键时回退到 zh-CN", () => {
  syncMainInstalledLocale(localePackJson);
  assert.equal(getMainLocale(), "en-US");
  assert.equal(tMain("app.title"), "Workbench");

  setMainPreviewLocale({
    ...localePackJson,
    selected: "ja-JP",
  });
  assert.equal(getMainLocale(), "ja-JP");
  assert.equal(tMain("app.nav.marketplace"), "マーケット");

  setMainPreviewLocale(null);
  assert.equal(getMainLocale(), "en-US");

  syncMainInstalledLocale(null);
  assert.equal(getMainLocale(), BUILTIN_LOCALE);
  assert.equal(tMain("app.title"), "桌面工作台");
});
