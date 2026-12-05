import { Button, Card, Dropdown, Input, Menu } from "@arco-design/web-react";
import { ChevronDown, Download, RefreshCw, Search } from "lucide-react";
import type { Listing } from "../../../main/plugins";
import { useT } from "../../app/i18n";
import { ActionBar, ActionButton } from "../../components/ActionBar";
import { rankCategories } from "./categories";
import { CategoryPicker } from "./CategoryPicker";
import { getCategoryItems, kinds, type MarketCategory } from "./PluginIdentity";

interface MarketFiltersProps {
  plugins: Listing[];
  installedOnly: boolean;
  category: MarketCategory;
  onSelectCategory: (category: MarketCategory) => void;
  query: string;
  onQueryChange: (query: string) => void;
  busy: boolean;
  sync: "loading" | "ready" | "offline";
  onRefresh: () => void;
  onImportLocal: () => void;
  onMountDev: () => void;
  showAddress: boolean;
  onToggleAddress: () => void;
  onManageSources: () => void;
  address: string;
  onAddressChange: (address: string) => void;
  onImportUrl: (url: string) => void;
}

export function MarketFilters({
  plugins, installedOnly, category, onSelectCategory, query, onQueryChange,
  busy, sync, onRefresh, onImportLocal, onMountDev, showAddress, onToggleAddress, onManageSources,
  address, onAddressChange, onImportUrl,
}: MarketFiltersProps) {
  const t = useT();
  const scoped = installedOnly ? plugins.filter((item) => item.installed) : plugins;
  const counts: Record<string, number> = {};
  for (const item of scoped) counts[item.manifest.kind] = (counts[item.manifest.kind] ?? 0) + 1;
  const { ordered, quick } = rankCategories(getCategoryItems(), counts, category);
  const hasOverflow = ordered.some((item) => item.count > 0 && !quick.some((q) => q.kind === item.kind));

  return (
    <Card size="small">
      <div className="stack-12">
        <ActionBar
          left={
            <>
              <ActionButton icon={<Download size={14} />} onClick={onImportLocal} disabled={busy}>
                {t("plugins.filters.importLocal")}
              </ActionButton>
              <ActionButton
                icon={<RefreshCw size={14} />}
                loading={sync === "loading"}
                disabled={busy || sync === "loading"}
                onClick={onRefresh}
              >
                {sync === "loading" ? t("plugins.filters.syncing") : t("plugins.filters.refresh")}
              </ActionButton>
              <Dropdown
                trigger="click"
                droplist={
                  <Menu
                    onClickMenuItem={(key) => {
                      if (key === "dev") onMountDev();
                      else if (key === "url") onToggleAddress();
                      else if (key === "sources") onManageSources();
                    }}
                  >
                    <Menu.Item key="url">{showAddress ? t("plugins.filters.collapseUrl") : t("plugins.filters.fromUrl")}</Menu.Item>
                    <Menu.Item key="dev">{t("plugins.filters.mountDev")}</Menu.Item>
                    <Menu.Item key="sources">{t("plugins.filters.manageSources")}</Menu.Item>
                  </Menu>
                }
              >
                <ActionButton disabled={busy} aria-label={t("plugins.filters.moreAria")}>
                  {t("plugins.filters.more")} <ChevronDown size={13} style={{ marginLeft: 4 }} />
                </ActionButton>
              </Dropdown>
            </>
          }
        />
        {showAddress && (
          <form
            style={{ display: "flex", gap: 8, alignItems: "center" }}
            onSubmit={(e) => {
              e.preventDefault();
              onImportUrl(address.trim());
            }}
          >
            <Input
              aria-label={t("plugins.filters.urlAria")}
              placeholder={t("plugins.filters.urlPlaceholder")}
              value={address}
              autoFocus
              onChange={onAddressChange}
              style={{ flex: 1 }}
            />
            <ActionButton variant="primary" htmlType="submit" disabled={busy || !address.trim()}>
              {t("plugins.filters.readUrl")}
            </ActionButton>
          </form>
        )}
        <Input
          allowClear
          prefix={<Search size={14} />}
          aria-label={t("plugins.filters.searchAria")}
          placeholder={t("plugins.filters.searchPlaceholder")}
          value={query}
          onChange={onQueryChange}
        />
        <div role="group" className="market-filter-bar" aria-label={t("plugins.filters.groupAria")}>
          <Button
            size="small"
            type={category === "all" ? "secondary" : "text"}
            className={`market-filter-chip${category === "all" ? " is-active" : ""}`}
            aria-pressed={category === "all"}
            onClick={() => onSelectCategory("all")}
          >
            <span>{t("plugins.filters.allLabel")}</span>
            <span className="market-filter-count">{scoped.length}</span>
          </Button>
          {quick.map((item) => {
            const { Icon } = kinds[item.kind];
            const active = category === item.kind;
            return (
              <Button
                key={item.kind}
                size="small"
                type={active ? "secondary" : "text"}
                icon={<Icon size={13} />}
                className={`market-filter-chip${active ? " is-active" : ""}`}
                aria-pressed={active}
                onClick={() => onSelectCategory(item.kind)}
              >
                <span>{item.label}</span>
                <span className="market-filter-count">{item.count}</span>
              </Button>
            );
          })}
          {hasOverflow && (
            <CategoryPicker ordered={ordered} totalCount={scoped.length} selected={category} onSelect={onSelectCategory} />
          )}
        </div>
      </div>
    </Card>
  );
}
