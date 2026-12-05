import { getAppConfig } from "./app-registry";
import { findNavMetaForPage, type Page } from "./navigation-meta";

export {
  findNavMetaForPage as findNavForPage,
  hasSecondaryMenu,
  primaryBucketKeyOf,
  primarySectionOf,
  type Page,
  type PrimarySection,
} from "./navigation-meta";

export function restorePage(): Page {
  const saved = history.state?.page;
  if (saved === "通知与反馈" || saved === "扩展页面" || saved === "插件市场") return saved;
  if (typeof saved === "string" && findNavMetaForPage(saved)) return saved;
  const config = getAppConfig();
  return config?.defaultPage ?? config?.navItems[0]?.defaultPage ?? config?.navItems[0]?.id ?? "插件市场";
}
