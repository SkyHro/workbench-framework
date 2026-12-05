import { Message } from "@arco-design/web-react";
import type { Locale as ArcoLocale } from "@arco-design/web-react/es/locale/interface";
import deDE from "@arco-design/web-react/es/locale/de-DE";
import enUS from "@arco-design/web-react/es/locale/en-US";
import esES from "@arco-design/web-react/es/locale/es-ES";
import frFR from "@arco-design/web-react/es/locale/fr-FR";
import jaJP from "@arco-design/web-react/es/locale/ja-JP";
import koKR from "@arco-design/web-react/es/locale/ko-KR";
import zhCN from "@arco-design/web-react/es/locale/zh-CN";
import zhHK from "@arco-design/web-react/es/locale/zh-HK";
import zhTW from "@arco-design/web-react/es/locale/zh-TW";
import type { LocalePack } from "@skyhro/workbench-plugin-contract";
import { useLayoutEffect, useMemo } from "react";
import type { Listing } from "../../main/plugins";
import {
  BUILTIN_LOCALE,
  activeLocaleVariantOf,
  applyLocalePackSync,
  formatLocaleChoiceValue,
  parseLocaleChoiceValue,
} from "../../shared/i18n";
import { WORKBENCH_SETTING_DEFINITIONS } from "../../shared/workbench-settings";
import { updateCatalog, useCatalog } from "../features/plugins/catalog-store";
import { desk } from "./bridge";
import { rendererI18n, t } from "./i18n";
import { useNavigationStore } from "./navigation-store";

function withFallbackSections(
  loc: Omit<ArcoLocale, "ColorPicker"> & Partial<Pick<ArcoLocale, "ColorPicker">>,
): ArcoLocale {
  return { ...loc, ColorPicker: loc.ColorPicker ?? enUS.ColorPicker };
}

const ARCO_LOCALES: Record<string, ArcoLocale> = {
  "zh-CN": zhCN,
  "en-US": enUS,
  "zh-TW": zhTW,
  "zh-HK": zhHK,
  "ja-JP": jaJP,
  "ko-KR": withFallbackSections(koKR),
  "fr-FR": withFallbackSections(frFR),
  "de-DE": withFallbackSections(deDE),
  "es-ES": withFallbackSections(esES),
};

function resolveArcoLocale(tag?: string): ArcoLocale {
  if (!tag) return zhCN;
  if (ARCO_LOCALES[tag]) return ARCO_LOCALES[tag];
  const base = tag.split("-")[0]?.toLowerCase();
  if (base === "en") return enUS;
  if (base === "ja") return jaJP;
  if (base === "ko") return ARCO_LOCALES["ko-KR"];
  if (base === "fr") return ARCO_LOCALES["fr-FR"];
  if (base === "de") return ARCO_LOCALES["de-DE"];
  if (base === "es") return ARCO_LOCALES["es-ES"];
  if (base === "zh") return zhTW;
  return zhCN;
}

export interface LocaleOption {
  value: string;
  label: string;
}

export function getActiveLocaleChoiceValue(plugins: Listing[]): string {
  const active = plugins.find((p) => p.enabled && p.installed?.kind === "i18n.locale");
  if (!active || active.installed?.kind !== "i18n.locale") return BUILTIN_LOCALE;
  const variant = activeLocaleVariantOf(active.installed);
  return variant ? formatLocaleChoiceValue(active.manifest.id, variant.locale) : BUILTIN_LOCALE;
}

export function listLocaleOptions(plugins: Listing[]): LocaleOption[] {
  const options: LocaleOption[] = [{ value: BUILTIN_LOCALE, label: t("settings.locale.builtin") }];
  for (const row of plugins) {
    if (row.installed?.kind !== "i18n.locale" || !row.installedCompatible) continue;
    for (const variant of row.installed.locales) {
      options.push({
        value: formatLocaleChoiceValue(row.manifest.id, variant.locale),
        label: `${variant.label} (${variant.locale}) · ${row.manifest.name}`,
      });
    }
  }
  return options;
}

export async function applyLocalePreference(rawValue: string): Promise<void> {
  const parsed = parseLocaleChoiceValue(rawValue);
  const plugins = useCatalog.getState().plugins;
  const active = plugins.find((p) => p.enabled && p.installed?.kind === "i18n.locale");

  if (parsed.kind === "builtin") {
    localStorage.setItem(WORKBENCH_SETTING_DEFINITIONS.locale.storageKey, BUILTIN_LOCALE);
    if (active) await updateCatalog(() => desk.changePlugin(active.manifest.id, "disable"));
    return;
  }

  let target: Listing | undefined;
  let targetLocale = parsed.locale;
  if (parsed.kind === "plugin") {
    target = plugins.find((p) => p.manifest.id === parsed.pluginId && p.installed?.kind === "i18n.locale");
  } else {
    target = plugins.find(
      (p) => p.installed?.kind === "i18n.locale" && p.installed.locales.some((v) => v.locale === parsed.locale),
    );
  }

  if (!target || target.installed?.kind !== "i18n.locale") {
    localStorage.setItem(WORKBENCH_SETTING_DEFINITIONS.locale.storageKey, BUILTIN_LOCALE);
    if (active) await updateCatalog(() => desk.changePlugin(active.manifest.id, "disable"));
    if (parsed.kind === "plugin") {
      Message.warning(t("settings.locale.missingPluginWarn", { id: parsed.pluginId }));
    }
    return;
  }

  if (!target.installed.locales.some((v) => v.locale === targetLocale)) {
    targetLocale = target.installed.locales[0]?.locale ?? BUILTIN_LOCALE;
  }
  const encoded = formatLocaleChoiceValue(target.manifest.id, targetLocale);
  localStorage.setItem(WORKBENCH_SETTING_DEFINITIONS.locale.storageKey, encoded);
  const action = target.enabled ? "select" : "enable";
  await updateCatalog(() => desk.changePlugin(target!.manifest.id, action, targetLocale));
}

export function useLocaleEffects() {
  const page = useNavigationStore((state) => state.page);
  const preview = useCatalog((state) => state.preview);
  const installedLocalePack = useCatalog(({ plugins }) => {
    const found = plugins.find((p) => p.enabled && p.installed?.kind === "i18n.locale")?.installed;
    return found?.kind === "i18n.locale" ? found : null;
  });

  const previewLocalePack: LocalePack | null =
    page === "插件市场" && preview?.kind === "i18n.locale" ? preview : null;
  const activePack = previewLocalePack ?? installedLocalePack;
  const activeVariant = useMemo(() => activeLocaleVariantOf(activePack), [activePack]);
  const activeLocale = activeVariant?.locale ?? BUILTIN_LOCALE;
  const activeDir = activeVariant?.dir ?? "ltr";
  const arcoLocale = useMemo(
    () => resolveArcoLocale(activeVariant?.arcoLocale ?? activeVariant?.locale),
    [activeVariant],
  );

  useLayoutEffect(() => {
    applyLocalePackSync(rendererI18n, activePack);
    document.documentElement.lang = activeLocale;
    document.documentElement.dir = activeDir;
    document.title = rendererI18n.t("app.title");
    if (!previewLocalePack) {
      const persisted = activePack
        ? formatLocaleChoiceValue(activePack.id, activeLocale)
        : BUILTIN_LOCALE;
      localStorage.setItem(WORKBENCH_SETTING_DEFINITIONS.locale.storageKey, persisted);
    }
  }, [activePack, activeLocale, activeDir, previewLocalePack]);

  return { activeLocale, activeDir, arcoLocale };
}
