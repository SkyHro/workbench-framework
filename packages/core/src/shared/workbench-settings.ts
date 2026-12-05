export type HistoryMode = "global" | "per-page";

export const WORKBENCH_SETTINGS_SCHEMA_ID = "workbench.settings";
export const WORKBENCH_SETTINGS_VERSION = 1;
export const HISTORY_LIMIT_MIN = 10;
export const HISTORY_LIMIT_MAX = 200;
export const DEFAULT_HISTORY_LIMIT = 50;

export interface WorkbenchSettingsValues {
  historyMode: HistoryMode;
  historyLimit: number;
  dark: boolean;
  fold: boolean;
  locale: string;
}

export type WorkbenchSettingKey = keyof WorkbenchSettingsValues;
export type WorkbenchSettingSectionId = "navigation" | "appearance";

export const WORKBENCH_SETTING_SECTIONS: readonly {
  id: WorkbenchSettingSectionId;
  title: string;
  description: string;
}[] = [
  { id: "navigation", title: "页面导航", description: "控制前进/后退作用域与历史快照保留上限" },
  { id: "appearance", title: "外观与布局", description: "控制主题配色模式与二级侧栏默认状态" },
];

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export type SettingValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

export interface WorkbenchSettingDefinition<K extends WorkbenchSettingKey = WorkbenchSettingKey> {
  key: K;
  section: WorkbenchSettingSectionId;
  title: string;
  description: string;
  defaultValue: WorkbenchSettingsValues[K];
  storageKey: string;
  validate: (raw: unknown) => SettingValidationResult<WorkbenchSettingsValues[K]>;
  readStorage: (raw: string | null, fallbackDark?: boolean) => WorkbenchSettingsValues[K];
  writeStorage: (value: WorkbenchSettingsValues[K]) => string;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateHistoryMode(raw: unknown): SettingValidationResult<HistoryMode> {
  if (raw === "global" || raw === "per-page") return { ok: true, value: raw };
  return { ok: false, error: "「后退 / 前进作用域」必须是 global 或 per-page" };
}

function validateHistoryLimit(raw: unknown): SettingValidationResult<number> {
  if (typeof raw !== "number" || !Number.isInteger(raw) || raw < HISTORY_LIMIT_MIN || raw > HISTORY_LIMIT_MAX) {
    return {
      ok: false,
      error: `「历史记录上限」必须是 ${HISTORY_LIMIT_MIN} 到 ${HISTORY_LIMIT_MAX} 之间的整数`,
    };
  }
  return { ok: true, value: raw };
}

function validateBooleanSetting(title: string) {
  return (raw: unknown): SettingValidationResult<boolean> =>
    typeof raw === "boolean" ? { ok: true, value: raw } : { ok: false, error: `「${title}」必须是布尔值` };
}

function validateLocaleSetting(raw: unknown): SettingValidationResult<string> {
  if (typeof raw !== "string" || !raw.trim() || raw.length > 160) {
    return { ok: false, error: "「界面语言」必须是非空字符串" };
  }
  return { ok: true, value: raw.trim() };
}

export const WORKBENCH_SETTING_DEFINITIONS: {
  [K in WorkbenchSettingKey]: WorkbenchSettingDefinition<K>;
} = {
  historyMode: {
    key: "historyMode",
    section: "navigation",
    title: "后退 / 前进作用域",
    description: "全局统一按时间线跨页回退/前进；按页面隔离则各一级模块独立维护栈",
    defaultValue: "global",
    storageKey: "historyMode",
    validate: validateHistoryMode,
    readStorage: (raw) => (raw === "per-page" ? "per-page" : "global"),
    writeStorage: (value) => value,
  },
  historyLimit: {
    key: "historyLimit",
    section: "navigation",
    title: "历史记录上限",
    description: `每个历史栈最多保留的导航快照条数（${HISTORY_LIMIT_MIN}–${HISTORY_LIMIT_MAX}）`,
    defaultValue: DEFAULT_HISTORY_LIMIT,
    storageKey: "historyLimit",
    validate: validateHistoryLimit,
    readStorage: (raw) => {
      if (!raw) return DEFAULT_HISTORY_LIMIT;
      const checked = validateHistoryLimit(Number(raw));
      return checked.ok ? checked.value : DEFAULT_HISTORY_LIMIT;
    },
    writeStorage: (value) => String(value),
  },
  dark: {
    key: "dark",
    section: "appearance",
    title: "深色模式",
    description: "与左下角主题切换按钮同步",
    defaultValue: false,
    storageKey: "mode",
    validate: validateBooleanSetting("深色模式"),
    readStorage: (raw, fallbackDark = false) => (raw ? raw === "dark" : fallbackDark),
    writeStorage: (value) => (value ? "dark" : "light"),
  },
  fold: {
    key: "fold",
    section: "appearance",
    title: "默认收起二级侧栏",
    description: "控制支持二级菜单页面的侧栏默认收起状态",
    defaultValue: false,
    storageKey: "fold",
    validate: validateBooleanSetting("默认收起二级侧栏"),
    readStorage: (raw) => raw === "yes",
    writeStorage: (value) => (value ? "yes" : "no"),
  },
  locale: {
    key: "locale",
    section: "appearance",
    title: "界面语言",
    description: "选择内置简体中文或已安装语言插件提供的语种，切换后即时生效",
    defaultValue: "zh-CN",
    storageKey: "locale",
    validate: validateLocaleSetting,
    readStorage: (raw) => (raw && raw.trim() ? raw.trim() : "zh-CN"),
    writeStorage: (value) => value,
  },
};

export const WORKBENCH_SETTING_KEYS = Object.keys(WORKBENCH_SETTING_DEFINITIONS) as WorkbenchSettingKey[];

export function defaultWorkbenchSettings(): WorkbenchSettingsValues {
  return {
    historyMode: WORKBENCH_SETTING_DEFINITIONS.historyMode.defaultValue,
    historyLimit: WORKBENCH_SETTING_DEFINITIONS.historyLimit.defaultValue,
    dark: WORKBENCH_SETTING_DEFINITIONS.dark.defaultValue,
    fold: WORKBENCH_SETTING_DEFINITIONS.fold.defaultValue,
    locale: WORKBENCH_SETTING_DEFINITIONS.locale.defaultValue,
  };
}

export function clampHistoryLimit(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_HISTORY_LIMIT;
  return Math.min(HISTORY_LIMIT_MAX, Math.max(HISTORY_LIMIT_MIN, Math.round(value)));
}

export function readWorkbenchSettingsFromStorage(storage: Pick<StorageLike, "getItem">, fallbackDark = false): WorkbenchSettingsValues {
  const result = {} as WorkbenchSettingsValues;
  for (const key of WORKBENCH_SETTING_KEYS) {
    const def = WORKBENCH_SETTING_DEFINITIONS[key];
    result[key] = def.readStorage(storage.getItem(def.storageKey), fallbackDark) as never;
  }
  return result;
}

export function writeWorkbenchSettingsToStorage(storage: Pick<StorageLike, "setItem">, values: WorkbenchSettingsValues): void {
  for (const key of WORKBENCH_SETTING_KEYS) {
    const def = WORKBENCH_SETTING_DEFINITIONS[key];
    const encoded = (def.writeStorage as (v: WorkbenchSettingsValues[typeof key]) => string)(values[key]);
    storage.setItem(def.storageKey, encoded);
  }
}

export interface WorkbenchSettingsDocument {
  schema: typeof WORKBENCH_SETTINGS_SCHEMA_ID;
  version: number;
  exportedAt: string;
  settings: WorkbenchSettingsValues;
}

export function serializeWorkbenchSettings(values: WorkbenchSettingsValues): string {
  return JSON.stringify({
    schema: WORKBENCH_SETTINGS_SCHEMA_ID,
    version: WORKBENCH_SETTINGS_VERSION,
    exportedAt: new Date().toISOString(),
    settings: { ...values },
  } satisfies WorkbenchSettingsDocument, null, 2);
}

export type ParseWorkbenchSettingsResult =
  | { ok: true; values: WorkbenchSettingsValues; appliedKeys: WorkbenchSettingKey[]; ignoredKeys: string[] }
  | { ok: false; error: string };

export function parseWorkbenchSettings(
  rawText: string,
  baseValues: WorkbenchSettingsValues = defaultWorkbenchSettings(),
): ParseWorkbenchSettingsResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText.replace(/^\uFEFF/, ""));
  } catch {
    return { ok: false, error: "配置文件不是合法的 JSON 格式" };
  }
  if (!isPlainRecord(parsed)) return { ok: false, error: "配置文件根节点必须是 JSON 对象" };
  if (parsed.schema !== WORKBENCH_SETTINGS_SCHEMA_ID) {
    return { ok: false, error: `配置文件标识不匹配（期望 ${WORKBENCH_SETTINGS_SCHEMA_ID}）` };
  }
  if (typeof parsed.version !== "number" || !Number.isInteger(parsed.version) || parsed.version < 1 || parsed.version > WORKBENCH_SETTINGS_VERSION) {
    return { ok: false, error: `不支持的配置版本（当前最高支持 v${WORKBENCH_SETTINGS_VERSION}）` };
  }
  if (!isPlainRecord(parsed.settings)) return { ok: false, error: "配置文件缺少有效的 settings 对象" };

  const nextValues: WorkbenchSettingsValues = { ...baseValues };
  const appliedKeys: WorkbenchSettingKey[] = [];
  const ignoredKeys: string[] = [];

  for (const [key, rawValue] of Object.entries(parsed.settings)) {
    if (!(key in WORKBENCH_SETTING_DEFINITIONS)) {
      ignoredKeys.push(key);
      continue;
    }
    const typedKey = key as WorkbenchSettingKey;
    const checked = WORKBENCH_SETTING_DEFINITIONS[typedKey].validate(rawValue);
    if (!checked.ok) return { ok: false, error: checked.error };
    nextValues[typedKey] = checked.value as never;
    appliedKeys.push(typedKey);
  }

  return { ok: true, values: nextValues, appliedKeys, ignoredKeys };
}

export function initialWindowBackgroundColor(isDark: boolean): string {
  return isDark ? "#111113" : "#f2f2f4";
}
