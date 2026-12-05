import { LayoutGrid, Store as StoreIcon } from "lucide-react";
import { workspacePages, pageNames, type Page } from "./navigation-meta";

export {
  hasSecondaryMenu,
  workspacePages,
  primaryBucketKeyOf,
  primarySectionOf,
  type Page,
  type PrimarySection,
} from "./navigation-meta";

export const themeActions = { light: "切换到深色", dark: "切换到浅色" };
export const pages = [
  { name: "工作台", icon: LayoutGrid },
  { name: "插件市场", icon: StoreIcon },
] as const;

export function restorePage(): Page {
  const saved = history.state?.page;
  if (saved === "通知与反馈" || saved === "扩展页面") return saved;
  if (pageNames.some((name) => name === saved && name !== "工作台") || workspacePages.includes(saved)) return saved;
  return "工作区概览";
}
