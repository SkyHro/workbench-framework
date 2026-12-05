import { Empty, Input, List, Modal, Tag, Typography } from "@arco-design/web-react";
import { Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCatalog } from "../features/plugins/catalog-store";
import { category } from "../features/plugins/PluginIdentity";
import { useWorkspace } from "../features/workspace/workspace-store";
import { useT } from "./i18n";
import type { Page } from "./navigation";
import { guardNavigation, useNavigationStore } from "./navigation-store";

interface SearchEntry {
  id: string;
  label: string;
  hint: string;
  kind: string;
  keywords: string;
  action: () => void;
}

function HighlightText({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const index = text.toLowerCase().indexOf(q.toLowerCase());
  if (index === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, index)}
      <mark className="quick-search-mark">{text.slice(index, index + q.length)}</mark>
      {text.slice(index + q.length)}
    </>
  );
}

export function QuickSearchModal({
  visible,
  onClose,
  nav,
}: {
  visible: boolean;
  onClose: () => void;
  nav: (page: Page) => void;
}) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const workspaceItems = useWorkspace((state) => state.items);
  const plugins = useCatalog((state) => state.plugins);
  const t = useT();

  useEffect(() => {
    if (!visible) return;
    setQuery("");
    setActiveIndex(0);
    const timer = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(timer);
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    resultsRef.current?.querySelector<HTMLElement>(".quick-search-row.is-active")?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, visible]);

  const items = useMemo<SearchEntry[]>(() => {
    const store = useNavigationStore.getState();
    const pageKind = t("app.quickSearch.kind.page");
    const basePages: SearchEntry[] = [
      { id: "nav:overview", label: t("app.nav.overview"), hint: t("app.quickSearch.page.overviewHint"), kind: pageKind, keywords: "工作区 概览 首页 workspace overview home", action: () => { store.setSelected(""); store.setPage("工作区概览"); } },
      { id: "nav:items", label: t("app.nav.items"), hint: t("app.quickSearch.page.itemsHint"), kind: pageKind, keywords: "示例列表 条目 items list", action: () => { store.setSelected(""); store.setPage("示例列表"); } },
      { id: "nav:market", label: `${t("app.nav.marketplace")} · ${t("app.marketTab.all")}`, hint: t("app.quickSearch.page.marketAllHint"), kind: pageKind, keywords: "插件市场 全部插件 marketplace plugins", action: () => { nav("插件市场"); store.selectMarketTab("全部插件"); } },
      { id: "nav:market-installed", label: `${t("app.nav.marketplace")} · ${t("app.marketTab.installed")}`, hint: t("app.quickSearch.page.marketInstalledHint"), kind: pageKind, keywords: "插件市场 已安装 installed", action: () => { nav("插件市场"); store.selectMarketTab("已安装"); } },
      { id: "nav:support-notice", label: `${t("app.nav.support")} · ${t("app.supportTab.notices")}`, hint: t("app.quickSearch.page.supportNoticeHint"), kind: pageKind, keywords: "通知 消息 公告 support notices", action: () => { nav("通知与反馈"); store.setSupportTab("通知"); } },
      { id: "nav:support-report", label: `${t("app.nav.support")} · ${t("app.supportTab.reports")}`, hint: t("app.quickSearch.page.supportReportHint"), kind: pageKind, keywords: "错误反馈 反馈 support issue reports", action: () => { nav("通知与反馈"); store.setSupportTab("错误反馈"); } },
    ];
    const extItems: SearchEntry[] = plugins.flatMap((row) =>
      row.enabled && row.installed?.kind === "extension"
        ? row.installed.contributions
            .filter((c) => c.slot === "workbench.page")
            .map((c) => ({
              id: `ext:${row.installed!.id}::${c.id}`,
              label: c.title,
              hint: row.manifest.name,
              kind: t("app.quickSearch.kind.extension"),
              keywords: `${c.title} ${row.manifest.name}`,
              action: () => store.openExtensionPage(`${row.installed!.id}::${c.id}`),
            }))
        : [],
    );
    const entryItems: SearchEntry[] = workspaceItems.map((item) => ({
      id: `item:${item.id}`,
      label: item.name,
      hint: `${item.category}${item.tags.length ? " · " + item.tags.join(", ") : ""}`,
      kind: t("app.quickSearch.kind.item"),
      keywords: `${item.name} ${item.category} ${item.description} ${item.tags.join(" ")}`,
      action: () => {
        store.setPage("示例列表");
        store.setSelected(item.id);
      },
    }));
    const pluginItems: SearchEntry[] = plugins.map(({ manifest }) => ({
      id: `plugin:${manifest.id}`,
      label: manifest.name,
      hint: `${category(manifest)} · ${manifest.publisher}`,
      kind: t("app.quickSearch.kind.plugin"),
      keywords: `${manifest.name} ${manifest.publisher} ${category(manifest)} ${manifest.description}`,
      action: () => {
        nav("插件市场");
        store.setMarketDetail(manifest.id);
      },
    }));
    return [...basePages, ...extItems, ...entryItems, ...pluginItems];
  }, [workspaceItems, plugins, nav, t]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 14);
    return items.filter((item) => item.keywords.toLowerCase().includes(q) || item.label.toLowerCase().includes(q)).slice(0, 20);
  }, [items, query]);

  function activate(entry?: SearchEntry) {
    if (!entry) return;
    onClose();
    guardNavigation(() => entry.action());
  }

  return (
    <Modal
      visible={visible}
      onCancel={onClose}
      footer={null}
      title={t("app.quickSearch.title")}
      className="quick-search-modal"
      unmountOnExit
    >
      <div className="quick-search-body">
        <Input
          ref={(node) => {
            inputRef.current = node?.dom ?? null;
          }}
          allowClear
          prefix={<Search size={15} />}
          aria-label={t("app.quickSearch.inputAria")}
          placeholder={t("app.quickSearch.placeholder")}
          value={query}
          onChange={(val) => {
            setQuery(val);
            setActiveIndex(0);
          }}
          onKeyDown={(e) => {
            if (!filtered.length) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActiveIndex((i) => (i + 1) % filtered.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIndex((i) => (i - 1 + filtered.length) % filtered.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              activate(filtered[activeIndex] ?? filtered[0]);
            }
          }}
        />
        <div className="quick-search-results" ref={resultsRef}>
          {!filtered.length ? (
            <Empty description={t("app.quickSearch.empty")} />
          ) : (
            <List
              size="small"
              bordered={false}
              dataSource={filtered}
              render={(item, idx) => (
                <List.Item key={item.id} style={{ padding: 0, borderBottom: 0 }}>
                  <button
                    type="button"
                    className={`quick-search-row${idx === activeIndex ? " is-active" : ""}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => activate(item)}
                  >
                    <span className="quick-search-main">
                      <span className="quick-search-label"><HighlightText text={item.label} query={query} /></span>
                      <Typography.Text type="secondary" className="quick-search-hint">
                        <HighlightText text={item.hint} query={query} />
                      </Typography.Text>
                    </span>
                    <Tag size="small">{item.kind}</Tag>
                  </button>
                </List.Item>
              )}
            />
          )}
        </div>
        <div className="quick-search-footer">
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t("app.quickSearch.footerHint")}
          </Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t("app.quickSearch.matchCount", { count: filtered.length })}
          </Typography.Text>
        </div>
      </div>
    </Modal>
  );
}
