import i18next, { type i18n } from "i18next";
import { useCallback } from "react";
import { initReactI18next, useTranslation } from "react-i18next";
import {
  BUILTIN_LOCALE,
  registerExtraMessages,
  setSharedTranslator,
  zhCNMessages,
  type TranslationKey,
  type TranslationParams,
} from "../../shared/i18n";

export type { TranslationKey, TranslationParams } from "../../shared/i18n";

export const rendererI18n: i18n = i18next.createInstance();

void rendererI18n.use(initReactI18next).init({
  initAsync: false,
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
      translation: zhCNMessages,
    },
  },
  react: {
    useSuspense: false,
  },
});

export function registerRendererMessages(messages: Record<string, string>): void {
  registerExtraMessages(messages);
  rendererI18n.addResourceBundle(BUILTIN_LOCALE, "translation", messages, true, true);
}

export function t(key: TranslationKey, params?: TranslationParams): string {
  return params ? rendererI18n.t(key, params) : rendererI18n.t(key);
}

setSharedTranslator(t);

export function useT() {
  const { t: translate, i18n } = useTranslation();
  return useCallback(
    (key: TranslationKey, params?: TranslationParams) => {
      void i18n.language;
      return params ? translate(key, params) : translate(key);
    },
    [translate, i18n.language],
  );
}
