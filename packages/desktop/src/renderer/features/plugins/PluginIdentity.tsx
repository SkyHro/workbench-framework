import { Languages, Palette, Pencil, Puzzle } from "lucide-react";
import type { Header } from "../../../main/plugins";
import { t, type TranslationKey } from "../../app/i18n";
import type { CategoryItem } from "./categories";

export const kinds = {
  extension: { labelKey: "plugins.kind.extension", Icon: Puzzle, keywords: ["extension", "扩展", "检查", "面板", "能力"] },
  "appearance.theme": { labelKey: "plugins.kind.theme", Icon: Palette, keywords: ["theme", "配色", "颜色", "浅色", "深色"] },
  "appearance.style": { labelKey: "plugins.kind.style", Icon: Pencil, keywords: ["style", "风格", "手绘", "外观"] },
  "i18n.locale": { labelKey: "plugins.kind.locale", Icon: Languages, keywords: ["locale", "i18n", "语言", "翻译", "英文", "language"] },
} satisfies Record<Header["kind"], { labelKey: TranslationKey; Icon: typeof Pencil; keywords: readonly string[] }>;

export type PluginKind = Header["kind"];
export type MarketCategory = "all" | PluginKind;

export function getCategoryItems(): CategoryItem<PluginKind>[] {
  return (Object.keys(kinds) as PluginKind[]).map((kind) => ({
    kind,
    label: t(kinds[kind].labelKey),
    keywords: kinds[kind].keywords,
  }));
}

export const category = (plugin: Header) => t(kinds[plugin.kind].labelKey);

export function Swatch({ plugin }: { plugin: Header }) {
  const { Icon } = kinds[plugin.kind];
  return <span className="plugin-icon"><Icon /></span>;
}
