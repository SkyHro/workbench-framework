import { Badge, Button, Divider, Menu } from "@arco-design/web-react";
import { Bell, Blocks, FileBarChart2, Moon, Puzzle, Radar, Settings, Sun, Wrench } from "lucide-react";
import { useMemo } from "react";
import { useCatalog } from "../features/plugins/catalog-store";
import { useSupport } from "../features/support/state";
import { ActionTooltip, COLLAPSED_MENU_TOOLTIP_PROPS } from "./ActionTooltip";
import { toggleTheme, useAppearance } from "./appearance-store";
import { useT, type TranslationKey } from "./i18n";
import { pages, primarySectionOf, type Page } from "./navigation";
import { guardNavigation, useNavigationStore } from "./navigation-store";

const PAGE_LABEL_KEYS: Record<(typeof pages)[number]["name"], TranslationKey> = {
  工作台: "app.nav.workspace",
  插件市场: "app.nav.marketplace",
};

function extensionIconFor(id: string, title: string) {
  const hint = `${id} ${title}`.toLowerCase();
  if (/巡检|audit|check|inspect|雷达/.test(hint)) return Radar;
  if (/依赖|dep|清单|统计|report|chart|overview|概览/.test(hint)) return FileBarChart2;
  if (/工具|tool|fix|修复/.test(hint)) return Wrench;
  if (/block|扩展|面板/.test(hint)) return Blocks;
  return Puzzle;
}

export function IconRail({ nav, onOpenSettings }: { nav: (page: Page) => void; onOpenSettings: () => void }) {
  const unread = useSupport((s) => s.notices.filter((n) => n.unread).length + s.reports.filter((r) => !r.seen).length);
  const page = useNavigationStore((state) => state.page);
  const extensionPageKey = useNavigationStore((state) => state.extensionPageKey);
  const openExtensionPage = useNavigationStore((state) => state.openExtensionPage);
  const plugins = useCatalog((state) => state.plugins);
  const dark = useAppearance((state) => state.dark);
  const t = useT();
  const modeAction = t(dark ? "app.theme.toLight" : "app.theme.toDark");

  const extPages = useMemo(
    () =>
      plugins.flatMap((row) =>
        row.enabled && row.installed?.kind === "extension"
          ? row.installed.contributions
              .filter((c) => c.slot === "workbench.page")
              .map((c) => ({ key: `${row.installed!.id}::${c.id}`, title: c.title }))
          : [],
      ),
    [plugins],
  );

  const primarySection = primarySectionOf(page);
  const activePrimary = pages.some((p) => p.name === primarySection) ? [primarySection] : [];
  const activeExtension = page === "扩展页面" && extensionPageKey ? [`ext:${extensionPageKey}`] : [];

  return (
    <div className="workbench-icon-rail">
      <div className="rail-top-group">
        <Menu
          collapse
          mode="vertical"
          className="rail-menu"
          aria-label={t("app.mainNavAria")}
          tooltipProps={COLLAPSED_MENU_TOOLTIP_PROPS}
          selectedKeys={activePrimary}
          onClickMenuItem={(key) => {
            nav(key === "工作台" ? "工作区概览" : (key as Page));
          }}
        >
          {pages.map(({ name, icon: Icon }) => (
            <Menu.Item key={name}>
              <Icon size={17} className="arco-icon" />
              <span className="rail-item-label">{t(PAGE_LABEL_KEYS[name])}</span>
            </Menu.Item>
          ))}
        </Menu>
        {extPages.length > 0 && (
          <>
            <Divider className="rail-divider" />
            <Menu
              collapse
              mode="vertical"
              className="rail-menu rail-ext-menu"
              aria-label={t("app.extNavAria")}
              tooltipProps={COLLAPSED_MENU_TOOLTIP_PROPS}
              selectedKeys={activeExtension}
              onClickMenuItem={(key) => {
                guardNavigation(() => openExtensionPage(key.slice(4)));
              }}
            >
              {extPages.map((item) => {
                const ExtIcon = extensionIconFor(item.key, item.title);
                return (
                  <Menu.Item key={`ext:${item.key}`}>
                    <ExtIcon size={17} className="arco-icon" />
                    <span className="rail-item-label">{item.title}</span>
                  </Menu.Item>
                );
              })}
            </Menu>
          </>
        )}
      </div>

      <div className="rail-bottom-group">
        <ActionTooltip content={unread > 0 ? t("app.rail.supportUnreadTooltip") : t("app.rail.supportTooltip")} position="right">
          <Button
            type="text"
            className="rail-footer-btn"
            aria-label={t("app.nav.support")}
            aria-current={page === "通知与反馈" ? "page" : undefined}
            onClick={() => nav("通知与反馈")}
            icon={
              <Badge count={unread} dot={unread > 0}>
                <Bell size={17} />
              </Badge>
            }
          />
        </ActionTooltip>
        <ActionTooltip content={modeAction} position="right">
          <Button
            type="text"
            className="rail-footer-btn"
            aria-label={modeAction}
            onClick={toggleTheme}
            icon={dark ? <Sun size={17} /> : <Moon size={17} />}
          />
        </ActionTooltip>
        <ActionTooltip content={t("app.rail.settings")} position="right">
          <Button
            type="text"
            className="rail-footer-btn"
            aria-label={t("app.rail.settings")}
            onClick={onOpenSettings}
            icon={<Settings size={17} />}
          />
        </ActionTooltip>
      </div>
    </div>
  );
}
