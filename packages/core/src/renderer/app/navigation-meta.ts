export interface NavMetaEntry {
  id: string;
  defaultPage?: string;
  subpages?: ReadonlyArray<{ id: string }>;
}

export const builtinPages = ["插件市场", "通知与反馈", "扩展页面"] as const;
export type Page = string;
export type PrimarySection = string;

let navMetaEntries: NavMetaEntry[] | null = null;

export function setRegisteredNavMeta(entries: NavMetaEntry[] | null): void {
  navMetaEntries = entries;
}

export function findNavMetaForPage(page: Page): NavMetaEntry | undefined {
  return (navMetaEntries ?? []).find(
    (item) => item.id === page || item.defaultPage === page || item.subpages?.some((sub) => sub.id === page),
  );
}

export function primarySectionOf(page: Page): PrimarySection {
  if (page === "插件市场" || page === "通知与反馈" || page === "扩展页面") return page;
  return findNavMetaForPage(page)?.id ?? page;
}

export function primaryBucketKeyOf(page: Page, extensionPageKey?: string | null): string {
  const section = primarySectionOf(page);
  if (section === "扩展页面" && extensionPageKey) return `扩展页面::${extensionPageKey}`;
  return section;
}

export function hasSecondaryMenu(page: Page): boolean {
  const section = primarySectionOf(page);
  if (section === "扩展页面") return false;
  if (section === "插件市场" || section === "通知与反馈") return true;
  if (navMetaEntries === null) return true;
  const navItem = findNavMetaForPage(page);
  return Boolean(navItem?.subpages?.length);
}
