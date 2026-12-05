import type { LocalePack, LocaleVariant } from "@skyhro/workbench-plugin-contract";
import i18next, { type i18n, type InitOptions } from "i18next";
import { mainMessages } from "./messages/main";
import { pluginMessages } from "./messages/plugins";
import { shellMessages } from "./messages/shell";
import { supportMessages } from "./messages/support";

export const BUILTIN_LOCALE = "zh-CN";

export const zhCNMessages = {
  ...shellMessages,
  ...pluginMessages,
  ...mainMessages,
  ...supportMessages,
} as const;

export type CoreTranslationKey = keyof typeof zhCNMessages;
export type TranslationKey = CoreTranslationKey | (string & {});
export type TranslationParams = Record<string, string | number>;

const extraZhCNMessages: Record<string, string> = {};
const activeInstances = new Set<i18n>();

export function registerExtraMessages(messages: Record<string, string>): void {
  Object.assign(extraZhCNMessages, messages);
  for (const instance of activeInstances) {
    instance.addResourceBundle(BUILTIN_LOCALE, "translation", messages, true, true);
  }
}

export type ParsedLocaleChoice =
  | { kind: "builtin" }
  | { kind: "plugin"; pluginId: string; locale: string }
  | { kind: "locale"; locale: string };

export function formatLocaleChoiceValue(pluginId: string, locale: string): string {
  return `${pluginId}::${locale}`;
}

export function parseLocaleChoiceValue(raw: string): ParsedLocaleChoice {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === BUILTIN_LOCALE) return { kind: "builtin" };
  const sep = trimmed.indexOf("::");
  if (sep > 0 && sep < trimmed.length - 2) {
    return {
      kind: "plugin",
      pluginId: trimmed.slice(0, sep),
      locale: trimmed.slice(sep + 2),
    };
  }
  return { kind: "locale", locale: trimmed };
}

export function activeLocaleVariantOf(pack: LocalePack | null | undefined, requested?: string): LocaleVariant | null {
  if (!pack || !pack.locales.length) return null;
  if (requested) {
    const matched = pack.locales.find((item) => item.locale === requested);
    if (matched) return matched;
  }
  if (pack.selected) {
    const selected = pack.locales.find((item) => item.locale === pack.selected);
    if (selected) return selected;
  }
  return pack.locales[0] ?? null;
}

function buildInitOptions(): InitOptions {
  return {
    lng: BUILTIN_LOCALE,
    fallbackLng: BUILTIN_LOCALE,
    keySeparator: false,
    nsSeparator: false,
    interpolation: {
      prefix: "{",
      suffix: "}",
      escapeValue: false,
    },
    resources: {
      [BUILTIN_LOCALE]: {
        translation: { ...zhCNMessages, ...extraZhCNMessages },
      },
    },
  };
}

export function createWorkbenchI18nSync(): i18n {
  const instance = i18next.createInstance();
  void instance.init({ ...buildInitOptions(), initAsync: false });
  activeInstances.add(instance);
  return instance;
}

export async function createWorkbenchI18n(): Promise<i18n> {
  const instance = i18next.createInstance();
  await instance.init(buildInitOptions());
  activeInstances.add(instance);
  return instance;
}

export function applyLocalePackSync(
  instance: i18n,
  pack: LocalePack | null | undefined,
  requestedLocale?: string,
): LocaleVariant | null {
  if (!pack) {
    void instance.changeLanguage(BUILTIN_LOCALE);
    return null;
  }
  for (const variant of pack.locales) {
    instance.addResourceBundle(variant.locale, "translation", variant.messages, true, true);
  }
  const active = activeLocaleVariantOf(pack, requestedLocale);
  void instance.changeLanguage(active?.locale ?? BUILTIN_LOCALE);
  return active;
}

export async function applyLocalePackToI18n(
  instance: i18n,
  pack: LocalePack | null | undefined,
  requestedLocale?: string,
): Promise<LocaleVariant | null> {
  if (!pack) {
    await instance.changeLanguage(BUILTIN_LOCALE);
    return null;
  }
  for (const variant of pack.locales) {
    instance.addResourceBundle(variant.locale, "translation", variant.messages, true, true);
  }
  const active = activeLocaleVariantOf(pack, requestedLocale);
  await instance.changeLanguage(active?.locale ?? BUILTIN_LOCALE);
  return active;
}

type SharedTranslator = (key: TranslationKey, params?: TranslationParams) => string;

function formatFallback(key: TranslationKey, params?: TranslationParams): string {
  const dict: Record<string, string> = { ...zhCNMessages, ...extraZhCNMessages };
  const template: string = dict[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_match, k: string) => (k in params ? String(params[k]) : `{${k}}`));
}

let sharedTranslator: SharedTranslator = formatFallback;

export function setSharedTranslator(fn: SharedTranslator): void {
  sharedTranslator = fn;
}

export function trShared(key: TranslationKey, params?: TranslationParams): string {
  return sharedTranslator(key, params);
}
