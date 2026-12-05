import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_HISTORY_LIMIT,
  HISTORY_LIMIT_MAX,
  HISTORY_LIMIT_MIN,
  WORKBENCH_SETTINGS_SCHEMA_ID,
  WORKBENCH_SETTINGS_VERSION,
  defaultWorkbenchSettings,
  parseWorkbenchSettings,
  readWorkbenchSettingsFromStorage,
  serializeWorkbenchSettings,
  writeWorkbenchSettingsToStorage,
} from "../src/shared/workbench-settings.ts";
import {
  MISSING_SETTINGS_IPC_MESSAGE,
  formatWorkbenchSettingsError,
} from "../src/shared/workbench-settings-errors.ts";

test("defaultWorkbenchSettings 返回全局历史模式、默认上限 50 与默认简体中文", () => {
  assert.deepEqual(defaultWorkbenchSettings(), {
    historyMode: "global",
    historyLimit: DEFAULT_HISTORY_LIMIT,
    dark: false,
    fold: false,
    locale: "zh-CN",
  });
});

test("serializeWorkbenchSettings 与 parseWorkbenchSettings 往返保留全部配置项", () => {
  const input = {
    historyMode: "per-page" as const,
    historyLimit: 120,
    dark: true,
    fold: true,
    locale: "workbench.locales::en-US",
  };
  const jsonText = serializeWorkbenchSettings(input);
  const parsed = JSON.parse(jsonText);
  assert.equal(parsed.schema, WORKBENCH_SETTINGS_SCHEMA_ID);
  assert.equal(parsed.version, WORKBENCH_SETTINGS_VERSION);

  const result = parseWorkbenchSettings(jsonText);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.values, input);
    assert.deepEqual(result.ignoredKeys, []);
  }
});

test("parseWorkbenchSettings 拒绝非法 JSON、错误 schema/version 与越界字段", () => {
  assert.equal(parseWorkbenchSettings("{bad json").ok, false);
  assert.equal(
    parseWorkbenchSettings(JSON.stringify({ schema: "other", version: 1, settings: {} })).ok,
    false,
  );
  assert.equal(
    parseWorkbenchSettings(JSON.stringify({ schema: WORKBENCH_SETTINGS_SCHEMA_ID, version: 99, settings: {} })).ok,
    false,
  );
  assert.equal(
    parseWorkbenchSettings(
      JSON.stringify({
        schema: WORKBENCH_SETTINGS_SCHEMA_ID,
        version: 1,
        settings: { historyLimit: HISTORY_LIMIT_MIN - 1 },
      }),
    ).ok,
    false,
  );
  assert.equal(
    parseWorkbenchSettings(
      JSON.stringify({
        schema: WORKBENCH_SETTINGS_SCHEMA_ID,
        version: 1,
        settings: { historyLimit: HISTORY_LIMIT_MAX + 1 },
      }),
    ).ok,
    false,
  );
  assert.equal(
    parseWorkbenchSettings(
      JSON.stringify({
        schema: WORKBENCH_SETTINGS_SCHEMA_ID,
        version: 1,
        settings: { historyLimit: 25.5 },
      }),
    ).ok,
    false,
  );
  assert.equal(
    parseWorkbenchSettings(
      JSON.stringify({
        schema: WORKBENCH_SETTINGS_SCHEMA_ID,
        version: 1,
        settings: { historyMode: "tab" },
      }),
    ).ok,
    false,
  );
});

test("parseWorkbenchSettings 安全忽略未知扩展键并对缺失键沿用基准值", () => {
  const base = {
    historyMode: "global" as const,
    historyLimit: 80,
    dark: true,
    fold: false,
    locale: "zh-CN",
  };
  const payload = JSON.stringify({
    schema: WORKBENCH_SETTINGS_SCHEMA_ID,
    version: 1,
    settings: {
      historyMode: "per-page",
      futureFlag: "enabled",
    },
  });
  const result = parseWorkbenchSettings(payload, base);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.values, {
      historyMode: "per-page",
      historyLimit: 80,
      dark: true,
      fold: false,
      locale: "zh-CN",
    });
    assert.deepEqual(result.appliedKeys, ["historyMode"]);
    assert.deepEqual(result.ignoredKeys, ["futureFlag"]);
  }
});

test("read/writeWorkbenchSettingsFromStorage 兼容现有 mode 与 fold 存储格式", () => {
  const map = new Map<string, string>([
    ["mode", "dark"],
    ["fold", "yes"],
  ]);
  const storage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
  assert.deepEqual(readWorkbenchSettingsFromStorage(storage, false), {
    historyMode: "global",
    historyLimit: 50,
    dark: true,
    fold: true,
    locale: "zh-CN",
  });

  writeWorkbenchSettingsToStorage(storage, {
    historyMode: "per-page",
    historyLimit: 30,
    dark: false,
    fold: false,
    locale: "workbench.locales::ja-JP",
  });
  assert.equal(map.get("historyMode"), "per-page");
  assert.equal(map.get("historyLimit"), "30");
  assert.equal(map.get("mode"), "light");
  assert.equal(map.get("fold"), "no");
  assert.equal(map.get("locale"), "workbench.locales::ja-JP");
});

test("parseWorkbenchSettings 兼容带 UTF-8 BOM 的导出文件", () => {
  const jsonText = `\uFEFF${serializeWorkbenchSettings({
    historyMode: "per-page",
    historyLimit: 75,
    dark: true,
    fold: false,
    locale: "zh-CN",
  })}`;
  const result = parseWorkbenchSettings(jsonText);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.values.historyMode, "per-page");
    assert.equal(result.values.historyLimit, 75);
  }
});

test("formatWorkbenchSettingsError 将缺失 IPC handler 与 Electron 前缀转为友好提示", () => {
  assert.equal(
    formatWorkbenchSettingsError(
      new Error("Error invoking remote method 'desk:importWorkbenchSettings': Error: No handler registered for 'desk:importWorkbenchSettings'"),
      "导入设置失败",
    ),
    MISSING_SETTINGS_IPC_MESSAGE,
  );
  assert.equal(
    formatWorkbenchSettingsError(
      new Error("Error invoking remote method 'desk:exportWorkbenchSettings': Error: No handler registered for 'desk:exportWorkbenchSettings'"),
      "导出设置失败",
    ),
    MISSING_SETTINGS_IPC_MESSAGE,
  );
  assert.equal(
    formatWorkbenchSettingsError(
      new Error("Error invoking remote method 'desk:importWorkbenchSettings': Error: 配置文件超过 1 MiB，请检查后重试"),
      "导入设置失败",
    ),
    "配置文件超过 1 MiB，请检查后重试",
  );
  assert.equal(formatWorkbenchSettingsError(null, "导入设置失败"), "导入设置失败");
});
