import {
  isRecord,
  parseEngines,
  readExtensionMetadata,
  validatePlugin,
  type ContributionMetadata,
  type Engines,
  type Extension,
  type PermissionSpec,
  type RuntimeKind,
  type SettingField,
} from "@skyhro/workbench-plugin-sdk";
import {
  parseAppearanceStyle,
  parseLocalePack,
  type LocalePackFields,
  type StyleManifestFields,
} from "./declarative.js";

export type {
  LocalePackFields,
  LocaleVariant,
  SketchInk,
  StyleManifestFields,
  StylePreset,
  StyleTokens,
  TextDirection,
} from "./declarative.js";

const keys = ["bg", "panel", "fg", "muted", "accent", "line"] as const;
export type Palette = Record<(typeof keys)[number], string>;

export interface Header {
  engines?: Engines;
  contributions?: ContributionMetadata[];
  runtime?: RuntimeKind;
  permissions?: PermissionSpec[];
  settings?: SettingField[];
  kind: "appearance.style" | "appearance.theme" | "i18n.locale" | "extension";
  id: string;
  name: string;
  description: string;
  publisher: string;
  version: string;
  apiVersion: 1 | 2 | 3 | 4;
  trial: boolean;
}

export interface Variant {
  name: string;
  light: Palette;
  dark: Palette;
}

export interface Theme extends Header {
  kind: "appearance.theme";
  light: Palette;
  dark: Palette;
  variants?: Variant[];
  selected?: string;
}

export type LocalePack = Header & LocalePackFields;

export type Manifest =
  | Extension
  | Theme
  | LocalePack
  | (Header & StyleManifestFields);

export function parsePackage(data: unknown): Manifest {
  if (!isRecord(data)) throw new Error("插件清单无效");
  if (data.kind === "extension") return validatePlugin(data);
  if (data.kind === "appearance.style") {
    return { ...parseHeader(data), ...parseAppearanceStyle(data) };
  }
  if (data.kind === "i18n.locale") {
    return { ...parseHeader(data), ...parseLocalePack(data) };
  }
  if (data.kind === "appearance.theme") return parseTheme(data);
  throw new Error("未知的插件类型或试用设置");
}

function luminance(hex: string) {
  const rgb = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function validatePalette(v: unknown): Palette {
  if (!isRecord(v) || keys.some((k) => typeof v[k] !== "string" || !/^#[\da-f]{6}$/i.test(String(v[k])))) {
    throw new Error("每套配色需要六个 #RRGGBB 语义色");
  }
  const p = Object.fromEntries(keys.map((k) => [k, v[k]])) as Palette;
  for (const fg of [p.fg, p.muted, p.accent]) {
    for (const bg of [p.bg, p.panel]) {
      const [a, b] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
      if ((a + 0.05) / (b + 0.05) < 4.5) throw new Error("配色的文字对比度须达到 4.5:1");
    }
  }
  return p;
}

function parseHeader(v: Record<string, unknown>) {
  const apiVersion = v.kind === "appearance.style" ? 3 : v.kind === "i18n.locale" ? 4 : 1;
  if (v.apiVersion !== apiVersion || (apiVersion === 3 && v.trial !== false)) {
    throw new Error("插件 API 或试用设置不匹配");
  }
  function field(key: string, max: number) {
    const value = v[key];
    if (typeof value !== "string" || !value.trim() || value.length > max) {
      throw new Error("清单字段无效：" + key);
    }
    return value.trim();
  }
  const id = field("id", 80), version = field("version", 32);
  if (!/^[a-z][a-z0-9.-]*$/.test(id) || !/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(version) || typeof v.trial !== "boolean") {
    throw new Error("请检查插件 ID、三段版本号和 trial 字段");
  }
  const engines = parseEngines(v.engines);
  return {
    ...(engines && { engines }),
    id,
    version,
    name: field("name", 80),
    publisher: field("publisher", 120),
    description: field("description", 2000),
    trial: v.trial,
    apiVersion: apiVersion as 1 | 3 | 4,
  };
}

function parseTheme(v: Record<string, unknown>): Theme {
  const header = parseHeader(v);
  let variants: Variant[] | undefined;
  if (v.variants !== undefined) {
    if (!Array.isArray(v.variants) || !v.variants.length || v.variants.length > 64) {
      throw new Error("配色列表无效");
    }
    variants = v.variants.map((item) => {
      if (!isRecord(item) || typeof item.name !== "string" || !item.name.trim() || item.name.length > 80) {
        throw new Error("配色名称无效");
      }
      return { name: item.name, light: validatePalette(item.light), dark: validatePalette(item.dark) };
    });
    if (new Set(variants.map((item) => item.name)).size !== variants.length) {
      throw new Error("配色名称重复");
    }
  }
  return {
    ...header,
    kind: "appearance.theme",
    light: variants?.[0].light ?? validatePalette(v.light),
    dark: variants?.[0].dark ?? validatePalette(v.dark),
    ...(variants ? { variants, selected: variants[0].name } : {}),
  };
}

export type Entry = Header & { sha256: string };

export function metadata(p: Header): Header {
  const { kind, id, name, description, publisher, version, apiVersion, trial } = p;
  return {
    kind, id, name, description, publisher, version, apiVersion, trial,
    ...(p.engines && { engines: p.engines }),
    ...(kind === "extension" ? {
      contributions: p.contributions,
      ...(p.runtime !== undefined && { runtime: p.runtime }),
      ...(p.permissions && { permissions: p.permissions }),
      ...(p.settings && { settings: p.settings }),
    } : {}),
  };
}

// Validate just the advertised contract without downloading or executing package code.
export function parseIndex(data: unknown): Entry[] {
  if (!isRecord(data) || data.schemaVersion !== 1 || !Array.isArray(data.plugins) || data.plugins.length > 5000) {
    throw new Error("无法识别市场目录");
  }
  const ids = new Set<string>();
  const releases = data.previousReleases ?? [];
  if (!Array.isArray(releases) || releases.length > 10000) throw new Error("市场历史版本无效");
  return [...data.plugins, ...releases].flatMap((v: unknown) => {
    if (!isRecord(v)) throw new Error("目录条目无效");
    if (v.apiVersion !== 1 && v.apiVersion !== 2 && v.apiVersion !== 3 && v.apiVersion !== 4) return [];
    if (typeof v.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(v.sha256)) throw new Error("目录摘要无效");
    let header: Header;
    if (v.kind === "extension") header = metadata(readExtensionMetadata(v));
    else if (
      v.kind === "appearance.theme" ||
      v.kind === "appearance.style" ||
      v.kind === "i18n.locale"
    ) {
      header = metadata({ ...parseHeader(v), kind: v.kind });
    } else {
      throw new Error("未知的插件类型");
    }
    const key = header.id + "@" + header.version;
    if (ids.has(key)) throw new Error("目录 ID 重复");
    ids.add(key);
    return [{ ...header, sha256: v.sha256 }];
  });
}
