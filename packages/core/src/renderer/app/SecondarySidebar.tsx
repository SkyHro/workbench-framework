import { Badge, Button, Menu, Typography } from "@arco-design/web-react";
import { Search } from "lucide-react";
import { useEffect, useReducer } from "react";
import { useCatalog } from "../features/plugins/catalog-store";
import { useSupport } from "../features/support/state";
import { ActionTooltip } from "./ActionTooltip";
import { getAppConfig } from "./app-registry";
import { useT } from "./i18n";
import { primarySectionOf } from "./navigation";
import type { MarketTab, SupportTab } from "./navigation-history";
import { useNavigationStore } from "./navigation-store";

interface SecondaryItem {
  key: string;
  label: string;
  count?: number;
}

export function SecondarySidebar({ onOpenSearch }: { onOpenSearch: () => void }) {
  const t = useT();
  const [, forceUpdate] = useReducer((n: number) => n + 1, 0);
  const page = useNavigationStore((state) => state.page);
  const marketTab = useNavigationStore((state) => state.marketTab);
  const supportTab = useNavigationStore((state) => state.supportTab);
  const setPage = useNavigationStore((state) => state.setPage);
  const setSelected = useNavigationStore((state) => state.setSelected);
  const selectMarketTab = useNavigationStore((state) => state.selectMarketTab);
  const setSupportTab = useNavigationStore((state) => state.setSupportTab);
  const plugins = useCatalog((state) => state.plugins);
  const notices = useSupport((state) => state.notices);
  const reports = useSupport((state) => state.reports);
  const config = getAppConfig();

  useEffect(() => {
    const unsubs: Array<() => void> = [];
    for (const navItem of config?.navItems ?? []) {
      for (const sub of navItem.subpages ?? []) {
        if (sub.subscribe) unsubs.push(sub.subscribe(() => forceUpdate()));
      }
    }
    return () => { for (const off of unsubs) off(); };
  }, [config]);

  const section = primarySectionOf(page);
  const appNav = config?.navItems.find(
    (item) => item.id === section || item.id === page || item.defaultPage === page || item.subpages?.some((sub) => sub.id === page),
  );
  let sectionLabel = section;
  if (section === "插件市场") sectionLabel = t("app.nav.marketplace");
  else if (section === "通知与反馈") sectionLabel = t("app.nav.support");
  else if (section === "扩展页面") sectionLabel = t("app.nav.extensionPage");
  else if (appNav) sectionLabel = t(appNav.label);

  const installedPluginsCount = plugins.filter((p) => p.installed).length;
  const unreadNoticesCount = notices.filter((n) => n.unread).length;

  let items: SecondaryItem[] = [];
  let activeKey = "";
  let onSelect: (key: string) => void = () => {};

  if (section === "插件市场") {
    items = [
      { key: "全部插件", label: t("app.marketTab.all"), count: plugins.length },
      { key: "已安装", label: t("app.marketTab.installed"), count: installedPluginsCount },
    ];
    activeKey = marketTab;
    onSelect = (key) => selectMarketTab(key as MarketTab);
  } else if (section === "通知与反馈") {
    items = [
      { key: "通知", label: t("app.supportTab.notices"), count: unreadNoticesCount },
      { key: "错误反馈", label: t("app.supportTab.reports"), count: reports.length },
    ];
    activeKey = supportTab;
    onSelect = (key) => setSupportTab(key as SupportTab);
  } else if (appNav?.subpages?.length) {
    items = appNav.subpages.map((sub) => ({
      key: sub.id,
      label: t(sub.label),
      ...(sub.count ? { count: sub.count() } : {}),
    }));
    activeKey = page;
    onSelect = (key) => {
      setSelected("");
      setPage(key);
    };
  }

  return (
    <div className="workbench-secondary-sidebar" aria-label={t("app.secondaryNavAria", { section: sectionLabel })}>
      <div className="secondary-header">
        <Typography.Text className="secondary-title">{sectionLabel}</Typography.Text>
        <ActionTooltip content={t("app.quickSearch.triggerTooltip")} position="bottom">
          <Button
            type="text"
            size="small"
            className="secondary-search-trigger"
            aria-label={t("app.quickSearch.triggerAria")}
            onClick={onOpenSearch}
          >
            <Search size={13} />
            <span className="secondary-kbd">{/mac/i.test(navigator.platform) ? "⌘K" : "Ctrl+K"}</span>
          </Button>
        </ActionTooltip>
      </div>
      <Menu
        className="secondary-menu"
        aria-label={t("app.secondaryNavListAria")}
        selectedKeys={[activeKey]}
        onClickMenuItem={onSelect}
      >
        {items.map((item) => (
          <Menu.Item key={item.key}>
            <span className="secondary-item-row">
              <span>{item.label}</span>
              {item.count !== undefined && (
                <span className="subpage-count" aria-hidden="true">
                  <Badge
                    count={item.count}
                    maxCount={999}
                    dotStyle={{
                      backgroundColor: item.key === activeKey ? "rgb(var(--primary-6))" : "var(--color-fill-3)",
                      color: item.key === activeKey ? "var(--primary-ink, #fff)" : "var(--color-text-2)",
                      boxShadow: "none",
                    }}
                  />
                </span>
              )}
            </span>
          </Menu.Item>
        ))}
      </Menu>
    </div>
  );
}
