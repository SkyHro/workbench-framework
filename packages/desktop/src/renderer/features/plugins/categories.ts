export interface CategoryItem<Kind extends string = string> {
  kind: Kind;
  label: string;
  keywords: readonly string[];
}

export interface RankedCategory<Kind extends string = string> extends CategoryItem<Kind> {
  count: number;
}

export interface CategoryOption<Kind extends string = string> {
  kind: "all" | Kind;
  label: string;
  count: number;
  keywords: readonly string[];
}

export function rankCategories<Kind extends string>(
  items: readonly CategoryItem<Kind>[],
  counts: Record<string, number>,
  selected: "all" | Kind,
  quickLimit = 4,
): { ordered: RankedCategory<Kind>[]; quick: RankedCategory<Kind>[] } {
  const withCounts: RankedCategory<Kind>[] = items.map(item => ({
    ...item,
    count: counts[item.kind] ?? 0,
  }));
  const ordered = [...withCounts].sort((a, b) => {
    const aEmpty = a.count === 0 ? 1 : 0;
    const bEmpty = b.count === 0 ? 1 : 0;
    if (aEmpty !== bEmpty) return aEmpty - bEmpty;
    return b.count - a.count;
  });
  const quick = ordered.filter(item => item.count > 0).slice(0, quickLimit);
  if (selected !== "all" && !quick.some(item => item.kind === selected)) {
    const active = ordered.find(item => item.kind === selected);
    if (active) quick.push(active);
  }
  return { ordered, quick };
}

export function filterCategories<Kind extends string>(
  ordered: readonly RankedCategory<Kind>[],
  totalCount: number,
  query: string,
  allLabel = "全部类型",
): CategoryOption<Kind>[] {
  const needle = query.trim().toLowerCase();
  const matched: CategoryOption<Kind>[] = ordered.filter(item => {
    if (!needle) return true;
    return [item.label, item.kind, ...item.keywords].some(text => text.toLowerCase().includes(needle));
  });
  const allMatches = !needle || ["全部类型", "全部", "all", allLabel.toLowerCase()].some(text => text.includes(needle));
  return allMatches
    ? [{ kind: "all", label: allLabel, count: totalCount, keywords: [] }, ...matched]
    : matched;
}
