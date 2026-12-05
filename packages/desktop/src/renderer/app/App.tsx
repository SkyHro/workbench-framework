import { Alert, Button, ConfigProvider, Empty, Space, Spin, Typography } from "@arco-design/web-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { loadCatalog, useCatalog } from "../features/plugins/catalog-store";
import { ExtensionPage } from "../features/plugins/ExtensionPage";
import { Marketplace } from "../features/plugins/Marketplace";
import { reportError } from "../features/support/error-reporter";
import { SupportCenter } from "../features/support/SupportCenter";
import { SupportEvents } from "../features/support/SupportEvents";
import { WorkspacePage } from "../features/workspace/WorkspacePage";
import { refreshWorkspace, useWorkspace } from "../features/workspace/workspace-store";
import { toggleSidebar, useAppearance } from "./appearance-store";
import { desk } from "./bridge";
import { useT } from "./i18n";
import { hasSecondaryMenu, primaryBucketKeyOf, type Page } from "./navigation";
import { canGoBackInPage, canGoForwardInPage, guardNavigation, useNavigationStore } from "./navigation-store";
import { QuickSearchModal } from "./QuickSearchModal";
import { SettingsModal } from "./SettingsModal";
import { Sidebar } from "./Sidebar";
import { TopControlsBar } from "./TopControlsBar";
import { useAppearanceEffects } from "./useAppearanceEffects";
import { useLocaleEffects } from "./useLocaleEffects";

function nav(page: Page) {
  guardNavigation(() => {
    useNavigationStore.getState().navigate(page);
    useWorkspace.setState({ error: "" });
  });
}

export function App() {
  const page = useNavigationStore((state) => state.page);
  const selected = useNavigationStore((state) => state.selected);
  const marketTab = useNavigationStore((state) => state.marketTab);
  const marketDetail = useNavigationStore((state) => state.marketDetail);
  const supportTab = useNavigationStore((state) => state.supportTab);
  const extensionPageKey = useNavigationStore((state) => state.extensionPageKey);
  const historyState = useNavigationStore((state) => state.historyState);
  const goBack = useNavigationStore((state) => state.goBack);
  const goForward = useNavigationStore((state) => state.goForward);
  const setScrollTop = useNavigationStore((state) => state.setScrollTop);
  const fold = useAppearance((state) => state.fold);
  const catalogStatus = useCatalog((state) => state.status);
  const workspaceError = useWorkspace((state) => state.error);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const t = useT();
  useAppearanceEffects();
  const { arcoLocale } = useLocaleEffects();

  const bucketKey = primaryBucketKeyOf(page, extensionPageKey);
  const scrollViewKey = `${bucketKey}::${page}::${marketTab}::${marketDetail}::${selected}::${supportTab}`;
  const canToggleSecondary = hasSecondaryMenu(page);
  const secondaryExpanded = canToggleSecondary && !fold;
  const canBack = canGoBackInPage({ historyState, page, extensionPageKey });
  const canForward = canGoForwardInPage({ historyState, page, extensionPageKey });

  useLayoutEffect(() => {
    document.documentElement.classList.toggle("is-mac", /mac/i.test(navigator.platform));
  }, []);

  useLayoutEffect(() => {
    const savedTop = useNavigationStore.getState().scrollTops[scrollViewKey] ?? 0;
    if (scrollRef.current) scrollRef.current.scrollTop = savedTop;
  }, [scrollViewKey]);

  useEffect(() => {
    if (workspaceError) reportError("workspace.load", workspaceError);
  }, [workspaceError]);

  useEffect(() => {
    void refreshWorkspace();
    void loadCatalog();
    const offWorkspace = desk.onWorkspaceChanged?.(() => void refreshWorkspace());
    function key(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey)) return;
      const modalOpen = document.querySelector('dialog:modal, .arco-modal-wrapper:not(:has(.quick-search-modal)), [role="dialog"][aria-modal="true"]');
      const lower = event.key.toLowerCase();
      if (lower === "k" && !modalOpen) {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (event.key === "\\" && !modalOpen && hasSecondaryMenu(useNavigationStore.getState().page)) {
        event.preventDefault();
        toggleSidebar();
      } else if (event.key === "[" && !modalOpen) {
        event.preventDefault();
        guardNavigation(() => useNavigationStore.getState().goBack());
      } else if (event.key === "]" && !modalOpen) {
        event.preventDefault();
        guardNavigation(() => useNavigationStore.getState().goForward());
      }
    }
    function mouseNav(event: MouseEvent) {
      if (event.button === 3) {
        event.preventDefault();
        guardNavigation(() => useNavigationStore.getState().goBack());
      } else if (event.button === 4) {
        event.preventDefault();
        guardNavigation(() => useNavigationStore.getState().goForward());
      }
    }
    window.addEventListener("keydown", key);
    window.addEventListener("mouseup", mouseNav);
    return () => {
      offWorkspace?.();
      window.removeEventListener("keydown", key);
      window.removeEventListener("mouseup", mouseNav);
    };
  }, []);

  let workspace;
  if (page === "工作区概览" || page === "示例列表") {
    workspace = <WorkspacePage page={page} nav={nav} notices={null} />;
  } else if (page === "通知与反馈") {
    workspace = <SupportCenter />;
  } else if (page === "插件市场" && catalogStatus === "ready") {
    workspace = <Marketplace notices={null} />;
  } else if (page === "扩展页面") {
    workspace = <ExtensionPage targetKey={extensionPageKey} />;
  } else {
    workspace = (
      <div className="page-layout">
        <main>
          <PageHeader title={t("app.nav.marketplace")} />
          {page === "插件市场" && catalogStatus === "loading" && (
            <Space style={{ padding: "24px 0" }}>
              <Spin />
              <Typography.Text type="secondary">{t("app.loadingCatalog")}</Typography.Text>
            </Space>
          )}
          {page === "插件市场" && catalogStatus === "restart" && (
            <Alert type="info" content={t("app.catalogRestart")} />
          )}
          {page === "插件市场" && catalogStatus === "error" && (
            <div className="stack-center" style={{ padding: "24px 0" }}>
              <Empty description={t("app.catalogError")} />
              <Button type="primary" onClick={() => void loadCatalog()}>{t("common.retry")}</Button>
            </div>
          )}
        </main>
      </div>
    );
  }

  return (
    <ConfigProvider locale={arcoLocale}>
      <div className={`layout workbench-shell${secondaryExpanded ? " is-expanded" : " is-collapsed"}`}>
        <div className="workbench-chrome-overlay">
          <TopControlsBar
            canToggleSecondary={canToggleSecondary}
            secondaryExpanded={secondaryExpanded}
            onToggleSecondary={toggleSidebar}
            canBack={canBack}
            canForward={canForward}
            onBack={() => guardNavigation(goBack)}
            onForward={() => guardNavigation(goForward)}
          />
        </div>
        <div className="workbench-main-row">
          <Sidebar
            nav={nav}
            secondaryExpanded={secondaryExpanded}
            onOpenSearch={() => setSearchOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
          <div className="workbench-stage">
            <div className="arco-layout-content workbench-surface">
              <div className="workbench-surface-drag" aria-hidden="true" />
              <div
                ref={scrollRef}
                className="workbench-scroll-body"
                onScroll={(e) => setScrollTop(scrollViewKey, e.currentTarget.scrollTop)}
              >
                {workspace}
              </div>
              <SupportEvents />
            </div>
          </div>
        </div>
        <QuickSearchModal visible={searchOpen} onClose={() => setSearchOpen(false)} nav={nav} />
        <SettingsModal visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
      </div>
    </ConfigProvider>
  );
}
