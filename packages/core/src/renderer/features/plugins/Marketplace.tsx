import { Button, Empty, List, Space, Switch, Tag, Typography } from "@arco-design/web-react";
import { TriangleAlert } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { PluginAction } from "../../../main/plugins";
import { hasPluginUpdate } from "../../../main/plugins/listing";
import { useNavigationStore } from "../../app/navigation-store";
import { t as tr, useT } from "../../app/i18n";
import { SubpageLayout } from "../../components/SubpageLayout";
import { reportError, reportWarning } from "../support/error-reporter";
import { updateCatalog, useCatalog } from "./catalog-store";
import { MarketFilters } from "./MarketFilters";
import { MarketSourcesModal } from "./MarketSourcesModal";
import { PluginDetails } from "./PluginDetails";
import { category, Swatch } from "./PluginIdentity";

export function Marketplace({ notices }: { notices: ReactNode }) {
  const t = useT();
  const { plugins, preview, setPreview: onPreview } = useCatalog();
  const detail = useNavigationStore((state) => state.marketDetail);
  const tab = useNavigationStore((state) => state.marketTab);
  const selectedCategory = useNavigationStore((state) => state.marketCategory);
  const query = useNavigationStore((state) => state.marketQuery);
  const { setMarketDetail: setDetail, selectMarketTab: setTab, selectMarketCategory: setCategory, setMarketQuery: setQuery } = useNavigationStore.getState();
  const [address, setAddress] = useState("");
  const [showAddress, setShowAddress] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [sync, setSync] = useState<"loading" | "ready" | "offline">("loading");
  const backButton = useRef<HTMLButtonElement>(null);
  const returnFocusTo = useRef<string | null>(null);
  const session = useRef(0);
  const current = plugins.find((row) => row.manifest.id === detail);

  useEffect(() => {
    let live = true;
    setSync("loading");
    updateCatalog(() => window.desk.refreshMarket())
      .then(() => { if (live) setSync("ready"); })
      .catch(() => {
        if (!live) return;
        setSync("offline");
        reportWarning(tr("plugins.market.offlineWarning"), { id: "market:offline" });
      });
    return () => { live = false; };
  }, [refresh]);

  function clearPreview() {
    onPreview(null);
    void window.desk.previewPlugin?.(null).catch(() => {});
  }

  function close() {
    session.current++;
    clearPreview();
    returnFocusTo.current = detail;
    setDetail("");
  }

  useEffect(() => () => { session.current++; clearPreview(); }, [onPreview]);

  useEffect(() => {
    session.current++;
    clearPreview();
  }, [tab, onPreview]);

  useLayoutEffect(() => {
    if (detail) backButton.current?.focus();
    else if (returnFocusTo.current) document.getElementById("plugin-" + returnFocusTo.current)?.focus();
    returnFocusTo.current = null;
  }, [detail]);

  useEffect(() => {
    if (!detail) return;
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") { e.preventDefault(); close(); }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [detail]);

  async function trial() {
    if (preview) { clearPreview(); return; }
    const pending = session.current;
    setBusy(true);
    try {
      const next = await window.desk.previewPlugin(detail);
      if (pending === session.current) onPreview(next);
    } catch (e) {
      if (pending === session.current) reportError("marketplace.preview", e);
    } finally {
      setBusy(false);
    }
  }

  async function change(action: PluginAction, variant?: string, id = detail) {
    const pending = session.current;
    setBusy(true);
    try {
      await updateCatalog(() => window.desk.changePlugin(id, action, variant));
      if (session.current === pending) onPreview(null);
    } catch (e) {
      if (pending === session.current) reportError("marketplace.change", e);
    } finally {
      setBusy(false);
    }
  }

  async function importPackage(url?: string) {
    const pending = session.current;
    setBusy(true);
    try {
      const id = url ? await window.desk.importPluginURL(url) : await window.desk.importPlugin();
      if (id) {
        await updateCatalog(() => window.desk.plugins());
        if (pending !== session.current) return;
        setDetail(id); setAddress(""); setShowAddress(false);
      }
    } catch (e) {
      if (pending === session.current) reportError("marketplace.import", e);
    } finally {
      setBusy(false);
    }
  }

  async function mountDev() {
    const pending = session.current;
    setBusy(true);
    try {
      const updated = await window.desk.mountDevPlugin();
      if (updated && pending === session.current) {
        await updateCatalog(async () => updated);
        const mounted = updated.find((r) => r.devMounted);
        if (mounted) setDetail(mounted.manifest.id);
      }
    } catch (e) {
      if (pending === session.current) reportError("marketplace.mountDev", e);
    } finally {
      setBusy(false);
    }
  }

  let content;
  if (current) {
    content = (
      <PluginDetails
        current={current}
        preview={preview}
        onPreview={onPreview}
        busy={busy}
        close={close}
        backButton={backButton}
        change={change}
        trial={trial}
      />
    );
  } else {
    const keyword = query.trim().toLowerCase();
    const filtered = selectedCategory !== "all" || Boolean(keyword);
    const list = plugins.filter(
      ({ manifest: p, installed }) =>
        (tab !== "已安装" || installed) &&
        (selectedCategory === "all" || p.kind === selectedCategory) &&
        [p.name, p.publisher, category(p), p.description].join(" ").toLowerCase().includes(keyword),
    );
    content = (
      <div className="stack-14 market">
        <MarketFilters
          plugins={plugins}
          installedOnly={tab === "已安装"}
          category={selectedCategory}
          onSelectCategory={setCategory}
          query={query}
          onQueryChange={setQuery}
          busy={busy}
          sync={sync}
          onRefresh={() => setRefresh((n) => n + 1)}
          onImportLocal={() => void importPackage()}
          onMountDev={() => void mountDev()}
          showAddress={showAddress}
          onToggleAddress={() => setShowAddress((v) => !v)}
          onManageSources={() => setSourcesOpen(true)}
          address={address}
          onAddressChange={setAddress}
          onImportUrl={(url) => void importPackage(url)}
        />
        {!list.length ? (
          <div className="stack-center" style={{ padding: "24px 0" }}>
            <Empty description={filtered ? t("plugins.market.emptyFiltered") : t("plugins.market.emptyInstalled")} />
            {filtered && <Button type="primary" size="small" onClick={() => { setQuery(""); setCategory("all"); }}>{t("plugins.market.resetFilters")}</Button>}
          </div>
        ) : (
          <List
            dataSource={list}
            render={(listing) => {
              const { manifest: p, installed, enabled, compatible, installedCompatible } = listing;
              return (
                <List.Item
                  key={p.id}
                  className="plugin-row"
                  actions={installed ? [<Switch key="sw" aria-label={t("plugins.market.enableSwitchAria", { name: p.name })} checked={enabled} disabled={busy || !installedCompatible} onChange={(checked) => void change(checked ? "enable" : "disable", undefined, p.id)} />] : undefined}
                >
                  <Button id={"plugin-" + p.id} type="text" long className="plugin-details" onClick={() => { session.current++; setDetail(p.id); }}>
                    <Swatch plugin={p} />
                    <span className="plugin-summary">
                      <Space size={6} wrap>
                        <strong>{p.name}</strong>
                        {listing.devMounted && <Tag size="small" color="arcoblue">{t("plugins.market.devTag")}</Tag>}
                        {p.runtime === "host" && <Tag size="small" color="orangered">{t("plugins.market.hostTag")}</Tag>}
                      </Space>
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t("plugins.market.summaryLine", { category: category(p), publisher: p.publisher })}</Typography.Text>
                    </span>
                    {!compatible || (installed && !installedCompatible) ? (
                      <Tag color="red" icon={<TriangleAlert size={12} />}>{!compatible ? t("plugins.market.incompatibleTag") : t("plugins.market.installedIncompatibleTag")}</Tag>
                    ) : (
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        {installed ? (hasPluginUpdate(listing) ? t("plugins.market.statusUpdatable") : "") : p.trial ? t("plugins.market.statusTrial") : t("plugins.market.statusInstallable")}
                      </Typography.Text>
                    )}
                  </Button>
                </List.Item>
              );
            }}
          />
        )}
      </div>
    );
  }

  return (
    <SubpageLayout
      group={t("app.nav.marketplace")}
      items={[
        { name: "全部插件", label: t("app.marketTab.all"), count: plugins.length },
        { name: "已安装", label: t("app.marketTab.installed"), count: plugins.filter((p) => p.installed).length },
      ]}
      active={tab}
      onChange={(next) => { session.current++; clearPreview(); setTab(next); }}
    >
      {notices}
      {content}
      <MarketSourcesModal visible={sourcesOpen} onClose={() => setSourcesOpen(false)} onChanged={() => setRefresh((n) => n + 1)} />
    </SubpageLayout>
  );
}
