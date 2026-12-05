import { Alert, Button, Card, Descriptions, Space, Tag, Typography } from "@arco-design/web-react";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import type { Listing, LocalePack, PluginAction, Theme } from "../../../main/plugins";
import { hasPluginUpdate } from "../../../main/plugins/listing";
import { desk } from "../../app/bridge";
import { useT } from "../../app/i18n";
import { ActionBar, ActionButton } from "../../components/ActionBar";
import { Select } from "../../components/Select";
import { reportError } from "../support/error-reporter";
import { updateCatalog } from "./catalog-store";
import { PluginConfigSection } from "./PluginConfigSection";
import { category, Swatch } from "./PluginIdentity";
import { PluginLocaleCard } from "./PluginLocaleCard";

interface DetailProps {
  current: Listing;
  preview: Theme | LocalePack | null;
  onPreview: (plugin: Theme | LocalePack | null) => void;
  busy: boolean;
  close: () => void;
  backButton: React.RefObject<HTMLButtonElement | null>;
  change: (action: PluginAction, variant?: string) => Promise<void>;
  trial: () => Promise<void>;
}

export function PluginDetails({
  current, preview, onPreview, busy, close, backButton, change, trial,
}: DetailProps) {
  const t = useT();
  const { manifest: p, installed, enabled, previous, devMounted } = current;
  const [devBusy, setDevBusy] = useState(false);
  const colors = preview?.kind === "appearance.theme" ? preview : (installed?.kind === "appearance.theme" ? installed : null);
  const localePack = preview?.kind === "i18n.locale" ? preview : (installed?.kind === "i18n.locale" ? installed : null);
  const update = hasPluginUpdate(current);
  const slotNames: Record<string, string> = {
    "item.detail": t("plugins.slot.itemDetail"),
    "item.actions": t("plugins.slot.itemActions"),
    "workspace.overview": t("plugins.slot.workspaceOverview"),
    "workbench.page": t("plugins.slot.workbenchPage"),
  };

  async function runDev(fn: () => Promise<Listing[]>) {
    setDevBusy(true);
    try { await updateCatalog(fn); } catch (e) { reportError("plugin.dev", e); } finally { setDevBusy(false); }
  }

  const factData = [
    { label: t("plugins.details.publisher"), value: p.publisher },
    {
      label: t("plugins.details.source"),
      value: devMounted ? t("plugins.details.sourceDev") : current.local ? t("plugins.details.sourceLocal") : current.available ? t("plugins.details.sourceMarket") : t("plugins.details.sourceOrphan"),
    },
    { label: t("plugins.details.compatibility"), value: t("plugins.details.compatibilityVal", { required: current.requiredClient, apiVersion: p.apiVersion, current: current.clientVersion }) },
    {
      label: t("plugins.details.permissions"),
      value:
        p.kind === "appearance.style" ? t("plugins.details.permStyle")
          : p.kind === "appearance.theme" ? t("plugins.details.permTheme")
          : p.kind === "i18n.locale" ? t("plugins.details.permLocale")
          : p.runtime === "host" ? t("plugins.details.permHost") : t("plugins.details.permSandbox"),
    },
    ...(p.kind === "extension"
      ? [{
          label: t("plugins.details.slotsLabel"),
          value: (
            <Space direction="vertical" size={2}>
              {current.manifest.contributions?.map((c) => (
                <span key={c.id}>
                  {slotNames[c.slot] ?? c.slot} · {c.title}（{c.type === "panel" ? (c.slot.endsWith(".actions") ? t("plugins.details.slotTrigger") : t("plugins.details.slotAuto")) : t("plugins.details.slotSave")}）
                </span>
              ))}
            </Space>
          ),
        }]
      : []),
    { label: t("plugins.details.depsLabel"), value: t("common.none") },
  ];

  const previewChoice = preview?.kind === "appearance.theme" || preview?.kind === "i18n.locale" ? preview.selected : undefined;

  return (
    <div className="stack-14 market">
      <Button
        type="text"
        icon={<ArrowLeft size={14} />}
        ref={(node) => {
          (backButton as React.MutableRefObject<HTMLButtonElement | null>).current =
            (node as unknown as { dom?: HTMLButtonElement })?.dom ?? (node as unknown as HTMLButtonElement | null);
        }}
        onClick={close}
        style={{ alignSelf: "flex-start", paddingLeft: 0 }}
      >
        {t("plugins.details.back")}
      </Button>
      <Card>
        <div className="stack-12">
          <div className="plugin-heading">
            <Swatch plugin={p} />
            <div style={{ display: "grid", gap: 4 }}>
              <Space size={8} wrap>
                <Typography.Title heading={4} style={{ margin: 0 }}>{p.name}</Typography.Title>
                {devMounted && <Tag color="arcoblue">{t("plugins.details.devBadge")}</Tag>}
                {p.runtime === "host" && <Tag color="orangered">{t("plugins.details.hostBadge")}</Tag>}
              </Space>
              <Typography.Text type="secondary" style={{ fontSize: 13 }}>{t("plugins.details.versionLine", { category: category(p), version: p.version })}</Typography.Text>
            </div>
          </div>
          <Typography.Paragraph style={{ margin: 0 }}>{p.description}</Typography.Paragraph>
          {devMounted && (
            <div className="workbench-status-card" style={{ background: "var(--color-fill-1)" }}>
              <Space direction="vertical" size={8} style={{ width: "100%" }}>
                <Typography.Text style={{ fontWeight: 500 }}>{t("plugins.details.devDir", { dir: devMounted.dir })}</Typography.Text>
                <ActionBar
                  left={<ActionButton variant="danger" disabled={busy || devBusy} onClick={() => void runDev(() => desk.unmountDevPlugin(p.id))}>{t("plugins.details.unmountDev")}</ActionButton>}
                  right={<ActionButton variant="primary" disabled={busy || devBusy} onClick={() => void runDev(() => desk.reloadDevPlugin(p.id))}>{t("plugins.details.reloadDev")}</ActionButton>}
                />
              </Space>
            </div>
          )}
          {!current.compatible && <Alert type="warning" content={t("plugins.details.incompatibleAlert", { required: current.requiredClient, current: current.clientVersion })} />}
          <ActionBar
            left={
              <>
                {!devMounted && installed && <ActionButton variant="danger" disabled={busy} onClick={() => change("uninstall")}>{t("plugins.details.uninstall")}</ActionButton>}
                {!devMounted && previous && <ActionButton disabled={busy || !current.rollbackCompatible} onClick={() => change("rollback")}>{t("plugins.details.rollback", { version: previous })}</ActionButton>}
                {(p.kind === "appearance.theme" || p.kind === "i18n.locale") && p.trial && current.available && current.compatible && (!installed || !enabled || update) && (
                  <ActionButton aria-pressed={!!preview} disabled={busy} onClick={trial}>{preview ? t("plugins.details.endTrial") : t("plugins.details.tryFree")}</ActionButton>
                )}
                {!devMounted && installed && (enabled || update) && (
                  <ActionButton disabled={busy || !current.installedCompatible} onClick={() => change(enabled ? "disable" : "enable")}>
                    {enabled ? t("plugins.details.disable") : t("plugins.details.enable")}
                  </ActionButton>
                )}
              </>
            }
            right={
              !devMounted && (!installed || update) ? (
                <ActionButton variant="primary" disabled={busy || !current.compatible} onClick={() => change("install", previewChoice)}>
                  {busy ? t("common.processing") : update ? (current.installedCompatible ? t("plugins.details.updateAndUse") : t("plugins.details.installCompatible")) : current.local ? t("plugins.details.installAndUse") : t("plugins.details.downloadAndInstall")}
                </ActionButton>
              ) : !devMounted && installed && !enabled ? (
                <ActionButton variant="primary" disabled={busy || !current.installedCompatible} onClick={() => change("enable")}>{t("plugins.details.enable")}</ActionButton>
              ) : undefined
            }
          />
          <Typography.Text type="secondary" role="status">
            {preview
              ? (preview.kind === "i18n.locale" ? t("plugins.details.statusPreviewLocale") : t("plugins.details.statusPreviewTheme"))
              : devMounted
                ? t("plugins.details.statusDev")
                : installed
                  ? t("plugins.details.statusInstalled", {
                      version: installed.version,
                      state: !current.installedCompatible ? t("plugins.details.stateIncompatible") : enabled ? t("plugins.details.stateEnabled") : t("plugins.details.stateDisabled"),
                    })
                  : t("plugins.details.statusNotInstalled")}
          </Typography.Text>
        </div>
      </Card>
      <Card title={t("plugins.details.infoTitle")} size="small">
        <Descriptions column={1} size="small" data={factData} />
      </Card>
      <PluginConfigSection listing={current} busy={busy || devBusy} />
      {localePack && (
        <PluginLocaleCard
          pack={localePack}
          disabled={busy || (!preview && !current.installedCompatible)}
          onSelectLocale={(nextLocale) => {
            if (preview?.kind === "i18n.locale") onPreview({ ...localePack, selected: nextLocale });
            else void change("select", nextLocale);
          }}
        />
      )}
      {colors && (
        <Card title={t("plugins.details.swatchesTitle")} size="small">
          <div className="stack-10">
            {colors.variants && (
              <label style={{ display: "grid", gap: 6, maxWidth: 260 }}>
                <span>{t("plugins.details.paletteScheme")}</span>
                <Select
                  disabled={busy || (!preview && !current.installedCompatible)}
                  value={colors.selected ?? colors.variants[0]?.name ?? ""}
                  options={colors.variants.map((v) => ({ value: v.name, label: v.name }))}
                  onChange={(nextValue) => {
                    const choice = colors.variants?.find((v) => v.name === nextValue);
                    if (!choice) return;
                    if (preview?.kind === "appearance.theme") onPreview({ ...colors, light: choice.light, dark: choice.dark, selected: choice.name });
                    else void change("select", choice.name);
                  }}
                />
              </label>
            )}
            {(["light", "dark"] as const).map((mode) => (
              <div className="swatches" key={mode}>
                <span>{mode === "light" ? t("plugins.details.light") : t("plugins.details.dark")}</span>
                {Object.entries(colors[mode]).map(([name, color]) => (
                  <i key={name} title={name + " " + color} style={{ backgroundColor: color }} />
                ))}
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
