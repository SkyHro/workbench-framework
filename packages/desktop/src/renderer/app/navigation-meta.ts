export const workspacePages = ["工作区概览", "示例列表"] as const;
export const pageNames = ["工作台", "插件市场"] as const;
export type Page = "通知与反馈" | "扩展页面" | Exclude<(typeof pageNames)[number], "工作台"> | (typeof workspacePages)[number];
export type PrimarySection = (typeof pageNames)[number] | "通知与反馈" | "扩展页面";

export function primarySectionOf(page: Page): PrimarySection {
  return workspacePages.includes(page as (typeof workspacePages)[number]) ? "工作台" : (page as PrimarySection);
}

export function primaryBucketKeyOf(page: Page, extensionPageKey?: string | null): string {
  const section = primarySectionOf(page);
  if (section === "扩展页面" && extensionPageKey) return `扩展页面::${extensionPageKey}`;
  return section;
}

export function hasSecondaryMenu(page: Page): boolean {
  const section = primarySectionOf(page);
  return section === "工作台" || section === "插件市场" || section === "通知与反馈";
}
