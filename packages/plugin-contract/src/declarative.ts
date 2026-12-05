import { isRecord } from "@skyhro/workbench-plugin-sdk";

export type StylePreset = "sketch" | "clean" | "compact";

export interface SketchInk {
  corners: number[];
  divider: number[];
  outline: number[];
}

export interface StyleTokens {
  radius?: number;
  borderWidth?: number;
  spacing?: "compact" | "normal" | "relaxed";
  fontPreset?: "system" | "hand" | "mono";
}

export interface StyleManifestFields {
  kind: "appearance.style";
  preset: StylePreset;
  ink?: SketchInk;
  tokens?: StyleTokens;
}

export type TextDirection = "ltr" | "rtl";

export interface LocaleVariant {
  locale: string;
  label: string;
  arcoLocale?: string;
  dir?: TextDirection;
  messages: Record<string, string>;
}

export interface LocalePackFields {
  kind: "i18n.locale";
  locales: LocaleVariant[];
  selected?: string;
}

function lengths(value: unknown, size?: number): number[] {
  if (!Array.isArray(value) || !value.length || value.length > 12 || (size && value.length !== size)
      || !value.every((n) => Number.isInteger(n) && n >= 1 && n <= 32)) {
    throw new Error("笔触长度需为 1 至 32 的整数");
  }
  return value;
}

function parseStyleTokens(raw: unknown): StyleTokens | undefined {
  if (raw === undefined) return undefined;
  if (!isRecord(raw)) throw new Error("风格 tokens 无效");
  const out: StyleTokens = {};
  if (raw.radius !== undefined) {
    if (typeof raw.radius !== "number" || !Number.isInteger(raw.radius) || raw.radius < 0 || raw.radius > 24) {
      throw new Error("tokens.radius 需为 0 至 24 的整数");
    }
    out.radius = raw.radius;
  }
  if (raw.borderWidth !== undefined) {
    if (typeof raw.borderWidth !== "number" || raw.borderWidth < 0 || raw.borderWidth > 4) {
      throw new Error("tokens.borderWidth 需在 0 至 4 之间");
    }
    out.borderWidth = raw.borderWidth;
  }
  if (raw.spacing !== undefined) {
    if (!["compact", "normal", "relaxed"].includes(String(raw.spacing))) {
      throw new Error("tokens.spacing 仅支持 compact / normal / relaxed");
    }
    out.spacing = raw.spacing as StyleTokens["spacing"];
  }
  if (raw.fontPreset !== undefined) {
    if (!["system", "hand", "mono"].includes(String(raw.fontPreset))) {
      throw new Error("tokens.fontPreset 仅支持 system / hand / mono");
    }
    out.fontPreset = raw.fontPreset as StyleTokens["fontPreset"];
  }
  return out;
}

export function parseAppearanceStyle(data: Record<string, unknown>): StyleManifestFields {
  const preset = data.preset;
  if (preset !== "sketch" && preset !== "clean" && preset !== "compact") {
    throw new Error("未知界面风格预设");
  }
  let ink: SketchInk | undefined;
  if (preset === "sketch") {
    if (!isRecord(data.ink)) throw new Error("缺少手绘笔触配置");
    ink = {
      corners: lengths(data.ink.corners, 8),
      divider: lengths(data.ink.divider),
      outline: lengths(data.ink.outline),
    };
  }
  const tokens = parseStyleTokens(data.tokens);
  return {
    kind: "appearance.style",
    preset,
    ...(ink ? { ink } : {}),
    ...(tokens ? { tokens } : {}),
  };
}

const LOCALE_TAG = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;

export function parseLocalePack(data: Record<string, unknown>): LocalePackFields {
  if (!Array.isArray(data.locales) || !data.locales.length || data.locales.length > 64) {
    throw new Error("语言包需包含 1 至 64 个语种条目");
  }
  const seen = new Set<string>();
  const locales: LocaleVariant[] = data.locales.map((item) => {
    if (!isRecord(item)) throw new Error("语种条目无效");
    const locale = typeof item.locale === "string" ? item.locale.trim() : "";
    if (!locale || locale.length > 32 || !LOCALE_TAG.test(locale)) {
      throw new Error("语种代码无效：" + String(item.locale ?? ""));
    }
    if (seen.has(locale)) throw new Error("语言包内的语种代码重复：" + locale);
    seen.add(locale);
    const label = typeof item.label === "string" ? item.label.trim() : "";
    if (!label || label.length > 80) throw new Error("语种显示名称无效：" + locale);
    let arcoLocale: string | undefined;
    if (item.arcoLocale !== undefined) {
      if (typeof item.arcoLocale !== "string" || !item.arcoLocale.trim() || item.arcoLocale.length > 32) {
        throw new Error("组件库语言映射无效：" + locale);
      }
      arcoLocale = item.arcoLocale.trim();
    }
    let dir: TextDirection | undefined;
    if (item.dir !== undefined) {
      if (item.dir !== "ltr" && item.dir !== "rtl") throw new Error("文本方向仅支持 ltr 或 rtl");
      dir = item.dir;
    }
    if (!isRecord(item.messages)) throw new Error("语种词条字典无效：" + locale);
    const entries = Object.entries(item.messages);
    if (entries.length > 10_000) throw new Error("单个语种词条数量超出上限");
    const messages: Record<string, string> = {};
    for (const [k, v] of entries) {
      if (!k.trim() || k.length > 160 || typeof v !== "string" || v.length > 8000) {
        throw new Error("语种词条键值无效：" + locale + " -> " + k);
      }
      messages[k] = v;
    }
    return { locale, label, ...(arcoLocale ? { arcoLocale } : {}), ...(dir ? { dir } : {}), messages };
  });
  let selected = locales[0].locale;
  if (data.selected !== undefined) {
    if (typeof data.selected !== "string" || !seen.has(data.selected)) {
      throw new Error("默认选中语种不在语言包内");
    }
    selected = data.selected;
  }
  return { kind: "i18n.locale", locales, selected };
}
