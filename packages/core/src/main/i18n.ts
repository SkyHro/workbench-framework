import type { LocalePack } from "@skyhro/workbench-plugin-contract";
import {
  applyLocalePackSync,
  createWorkbenchI18nSync,
  setSharedTranslator,
  type TranslationKey,
  type TranslationParams,
} from "../shared/i18n";

const mainI18n = createWorkbenchI18nSync();

let activeInstalledPack: LocalePack | null = null;
let previewPack: LocalePack | null = null;

export function tMain(key: TranslationKey, params?: TranslationParams): string {
  return params ? mainI18n.t(key, params) : mainI18n.t(key);
}

setSharedTranslator(tMain);

export function getMainLocale(): string {
  return mainI18n.language;
}

export function syncMainInstalledLocale(pack: LocalePack | null): void {
  activeInstalledPack = pack;
  if (!previewPack) {
    applyLocalePackSync(mainI18n, activeInstalledPack);
  }
}

export function setMainPreviewLocale(pack: LocalePack | null): void {
  previewPack = pack;
  applyLocalePackSync(mainI18n, previewPack ?? activeInstalledPack);
}
