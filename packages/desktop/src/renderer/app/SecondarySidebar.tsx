import { Badge, Button, Menu, Typography } from "@arco-design/web-react";
import { Search } from "lucide-react";
import { useCatalog } from "../features/plugins/catalog-store";
import { useSupport } from "../features/support/state";
import { useWorkspace } from "../features/workspace/workspace-store";
import { ActionTooltip } from "./ActionTooltip";
import { useT } from "./i18n";
import { primarySectionOf, type PrimarySection } from "./navigation";
import type { MarketTab, SupportTab } from "./navigation-history";
import { useNavigationStore } from "./navigation-store";

interface SecondaryItem {
  key: string;
  label: string;
  count?: number;
}

export function SecondarySidebar({ onOpenSearch }: { onOpenSearch: () => void }) {
  const t = useT();
  const page = useNavigationStore((state) => state.page);
  const marketTab = useNavigationStore((state) => state.marketTab);
  const supportTab = useNavigationStore((state) => state.supportTab);
  const setPage = useNavigationStore((state) => state.setPage);
  const setSelected = useNavigationStore((state) => state.setSelected);
  const selectMarketTab = useNavigationStore((state) => state.selectMarketTab);
  const setSupportTab = useNavigationStore((state) => state.setSupportTab);
  const itemsCount = useWorkspace((state) => state.items.length);
  const plugins = useCatalog((state) => state.plugins);
  const notices = useSupport((state) => state.notices);
  const reports = useSupport((state) => state.reports);

  const section = primarySectionOf(page);
  const sectionLabels: Record<PrimarySection, string> = {
    工作台: t("app.nav.workspace"),
    插件市场: t("app.nav.marketplace"),
    通知与反馈: t("app.nav.support"),
    扩展页面: t("app.nav.extensionPage"),
  };
  const sectionLabel = sectionLabels[section] ?? section;
  const installedPluginsCount = plugins.filter((p) => p.installed).length;
  const unreadNoticesCount = notices.filter((n) => n.unread).length;

  let items: SecondaryItem[] = [];
  let activeKey = "";
  let onSelect: (key: string) => void = () => {};

  if (section === "工作台") {
    items = [
      { key: "工作区概览", label: t("app.nav.overview") },
      { key: "示例列表", label: t("app.nav.items"), count: itemsCount },
    ];
    activeKey = page;
    onSelect = (key) => {
      setSelected("");
      setPage(key as "工作区概览" | "示例列表");
    };
  } else if (section === "插件市场") {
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
                      backgroundColor: activeKey === item.key ? "rgb(var(--primary-6))" : "var(--color-fill-3)",
                      color: activeKey === item.key ? "var(--primary-ink, #fff)" : "var(--color-text-2)",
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
