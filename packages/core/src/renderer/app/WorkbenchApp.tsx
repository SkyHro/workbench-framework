import { Alert, Button, ConfigProvider, Empty, Space, Spin, Typography } from "@arco-design/web-react";
import { Component, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { I18nextProvider } from "react-i18next";
import { PageHeader } from "../components/PageHeader";
import { loadCatalog, useCatalog } from "../features/plugins/catalog-store";
import { ExtensionPage } from "../features/plugins/ExtensionPage";
import { Marketplace } from "../features/plugins/Marketplace";
import { SupportCenter } from "../features/support/SupportCenter";
import { SupportEvents } from "../features/support/SupportEvents";
import { desk } from "./bridge";
import { getAppConfig, setAppConfig, type WorkbenchAppConfig } from "./app-registry";
import { toggleSidebar, useAppearance } from "./appearance-store";
import { registerRendererMessages, rendererI18n, useT } from "./i18n";
import { findNavForPage, hasSecondaryMenu, primaryBucketKeyOf, type Page } from "./navigation";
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
  });
}

class StageErrorBoundary extends Component<{ resetKey: string; children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="page-layout">
        <main>
          <Empty description={this.state.error.message || "页面渲染出错"} />
          <div style={{ display: "flex", justifyContent: "center", marginTop: 12 }}>
            <Button type="primary" onClick={() => this.setState({ error: null })}>重试</Button>
          </div>
        </main>
      </div>
    );
  }
}

export function WorkbenchApp({ config }: { config: WorkbenchAppConfig }) {
  if (getAppConfig() !== config) {
    setAppConfig(config);
    if (config.extraMessages) registerRendererMessages(config.extraMessages);
  }

  const page = useNavigationStore((state) => state.page);
  const selected = useNavigationStore((state) => state.selected);
  const setSelected = useNavigationStore((state) => state.setSelected);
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
  const scrollRef = useRef<HTMLDivElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const t = useT();
  useAppearanceEffects();
  const { arcoLocale } = useLocaleEffects();

  useLayoutEffect(() => {
    const state = useNavigationStore.getState();
    const valid = state.page === "插件市场" || state.page === "通知与反馈" || state.page === "扩展页面" || Boolean(findNavForPage(state.page));
    if (!valid && config.defaultPage) state.syncDefaultPage(config.defaultPage);
  }, [config]);

  const bucketKey = primaryBucketKeyOf(page, extensionPageKey);
  const scrollViewKey = `${bucketKey}::${page}::${marketTab}::${marketDetail}::${selected}::${supportTab}`;
  const canToggleSecondary = hasSecondaryMenu(page);
  const secondaryExpanded = canToggleSecondary && !fold;
  const canBack = canGoBackInPage({ historyState, page, extensionPageKey });
  const canForward = canGoForwardInPage({ historyState, page, extensionPageKey });

  useLayoutEffect(() => {
    const isMacDesktop = desk?.platformMode !== "web" && /mac/i.test(navigator.platform);
    document.documentElement.classList.toggle("is-mac", isMacDesktop);
  }, []);

  useLayoutEffect(() => {
    const savedTop = useNavigationStore.getState().scrollTops[scrollViewKey] ?? 0;
    if (scrollRef.current) scrollRef.current.scrollTop = savedTop;
  }, [scrollViewKey]);

  useEffect(() => {
    void loadCatalog();
    const offInit = config.onInit?.();
    function key(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey)) return;
      const modalOpen = document.querySelector('dialog:modal, .arco-modal-wrapper:not(:has(.quick-search-modal)), [role="dialog"][aria-modal="true"]');
      const lower = event.key.toLowerCase();
      if (lower === "k" && !modalOpen) { event.preventDefault(); setSearchOpen((prev) => !prev); }
      else if (event.key === "\\" && !modalOpen && hasSecondaryMenu(useNavigationStore.getState().page)) { event.preventDefault(); toggleSidebar(); }
      else if (event.key === "[" && !modalOpen) { event.preventDefault(); guardNavigation(() => useNavigationStore.getState().goBack()); }
      else if (event.key === "]" && !modalOpen) { event.preventDefault(); guardNavigation(() => useNavigationStore.getState().goForward()); }
    }
    function mouseNav(event: MouseEvent) {
      if (event.button === 3) { event.preventDefault(); guardNavigation(() => useNavigationStore.getState().goBack()); }
      else if (event.button === 4) { event.preventDefault(); guardNavigation(() => useNavigationStore.getState().goForward()); }
    }
    window.addEventListener("keydown", key);
    window.addEventListener("mouseup", mouseNav);
    return () => {
      offInit?.();
      window.removeEventListener("keydown", key);
      window.removeEventListener("mouseup", mouseNav);
    };
  }, [config]);

  const activeNav = config.navItems.find(
    (item) => item.id === page || item.defaultPage === page || item.subpages?.some((sub) => sub.id === page),
  );
  let workspace;
  if (activeNav) {
    workspace = activeNav.render({ page, nav, selected, setSelected });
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
            <Space style={{ padding: "24px 0" }}><Spin /><Typography.Text type="secondary">{t("app.loadingCatalog")}</Typography.Text></Space>
          )}
          {page === "插件市场" && catalogStatus === "restart" && <Alert type="info" content={t("app.catalogRestart")} />}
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
    <I18nextProvider i18n={rendererI18n}>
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
          <Sidebar nav={nav} secondaryExpanded={secondaryExpanded} onOpenSearch={() => setSearchOpen(true)} onOpenSettings={() => setSettingsOpen(true)} />
          <div className="workbench-stage">
            <div className="arco-layout-content workbench-surface">
              <div className="workbench-surface-drag" aria-hidden="true" />
              <div ref={scrollRef} className="workbench-scroll-body" onScroll={(e) => setScrollTop(scrollViewKey, e.currentTarget.scrollTop)}>
                <StageErrorBoundary resetKey={scrollViewKey}>{workspace}</StageErrorBoundary>
              </div>
              <SupportEvents />
            </div>
          </div>
        </div>
        <QuickSearchModal visible={searchOpen} onClose={() => setSearchOpen(false)} nav={nav} />
        <SettingsModal visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
      </div>
      </ConfigProvider>
    </I18nextProvider>
  );
}
