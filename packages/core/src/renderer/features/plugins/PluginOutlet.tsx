import { Button, Card, Collapse, Message, Space, Spin, Tag, Typography } from "@arco-design/web-react";
import type { Contribution, PluginOutput, Slot } from "@skyhro/workbench-plugin-sdk";
import { useCallback, useEffect, useState } from "react";
import type { CorePluginItem } from "../../../shared/model";
import type { Listing } from "../../../main/plugins";
import { getAppConfig } from "../../app/app-registry";
import { desk } from "../../app/bridge";
import { useT } from "../../app/i18n";
import type { Page } from "../../app/navigation";
import { useNavigationStore } from "../../app/navigation-store";
import { ActionBar, ActionButton } from "../../components/ActionBar";
import { reportError } from "../support/error-reporter";
import { StructuredViewRenderer } from "./StructuredView";

export type OutletTarget = { pluginId: string; version: string; item: Contribution; missingAuth?: boolean };

function targets(plugins: Listing[], slot: Slot): OutletTarget[] {
  return plugins.flatMap<OutletTarget>(({ enabled, installed, grantedPermissions }) => {
    if (!enabled || !installed || installed.kind !== "extension") return [];
    const key = { pluginId: installed.id, version: installed.version };
    const granted = new Set(grantedPermissions ?? []);
    const missingAuth = installed.runtime === "host" && (installed.permissions ?? []).some((p) => !granted.has(p.kind));
    return installed.contributions.filter((c) => c.slot === slot).map((item) => ({ ...key, item, missingAuth }));
  });
}

function ExtensionView({ target, item: targetItem }: { target: OutletTarget; item?: CorePluginItem }) {
  const tr = useT();
  const { pluginId, item, version, missingAuth } = target;
  const isActionSlot = item.slot === "item.actions";
  const [output, setOutput] = useState<PluginOutput | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const execute = useCallback(async (action?: { id: string; formValues?: Record<string, string | number | boolean> }) => {
    setBusy(true);
    setError("");
    try {
      const res = await desk.runExtension(item.slot, pluginId, item.id, targetItem?.id, action);
      setOutput(res.output);
      if (res.effects?.refresh) {
        void getAppConfig()?.onExtensionRefresh?.();
        window.dispatchEvent(new CustomEvent("workbench:refresh"));
      }
      for (const note of res.effects?.notifications ?? []) {
        Message.info(note);
      }
      if (res.effects?.navigate) {
        const nav = useNavigationStore.getState();
        nav.navigate(res.effects.navigate.page as Page);
        if (res.effects.navigate.targetId) nav.setSelected(res.effects.navigate.targetId);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [item.slot, pluginId, item.id, targetItem?.id]);

  useEffect(() => {
    if (item.type !== "panel" || isActionSlot || missingAuth) return;
    void execute();
  }, [item.type, isActionSlot, missingAuth, version, execute]);

  async function saveExport() {
    setBusy(true);
    setError("");
    try {
      await desk.extensionExport(item.slot, pluginId, item.id, targetItem?.id);
    } catch (e) {
      reportError("plugin.export", e);
    } finally {
      setBusy(false);
    }
  }

  function openPluginDetail() {
    const nav = useNavigationStore.getState();
    nav.navigate("插件市场");
    nav.setMarketDetail(pluginId);
  }

  if (item.type === "markdown") {
    return (
      <section aria-label={item.title}>
        <Button disabled={busy} onClick={() => void saveExport()}>{item.title}</Button>
      </section>
    );
  }

  const [headline, ...stackLines] = error.split("\n");
  const body = (
    <div className="stack-10">
      {missingAuth && (
        <div className="workbench-status-card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <Space size={8}>
            <Tag color="orangered">{tr("plugins.outlet.authTag")}</Tag>
            <Typography.Text>{tr("plugins.outlet.needsAuthDesc")}</Typography.Text>
          </Space>
          <Button size="mini" type="primary" onClick={openPluginDetail}>{tr("plugins.outlet.goDetailAuthorize")}</Button>
        </div>
      )}
      {!missingAuth && busy && !isActionSlot && <Spin tip={tr("plugins.outlet.loadingResult")} />}
      {!missingAuth && !error && typeof output === "string" && (
        <Typography.Paragraph style={{ whiteSpace: "pre-wrap", margin: 0 }}>{output}</Typography.Paragraph>
      )}
      {!missingAuth && !error && output && typeof output === "object" && (
        <StructuredViewRenderer
          view={output}
          handlers={{
            busy,
            onCallback: (id, formValues) => void execute({ id, ...(formValues ? { formValues } : {}) }),
            onExport: () => void saveExport(),
            onNavigate: (targetPage) => useNavigationStore.getState().navigate(targetPage as Page),
          }}
        />
      )}
      {error && (
        <div className="workbench-status-card" role="region" aria-label={tr("plugins.outlet.errorRegionAria")}>
          <Space direction="vertical" size={8} style={{ width: "100%" }}>
            <Space size={8}>
              <Tag color="red">{tr("plugins.outlet.blockedTag")}</Tag>
              <Typography.Text style={{ fontWeight: 500 }}>{headline}</Typography.Text>
            </Space>
            {stackLines.length > 0 && (
              <Collapse bordered={false}>
                <Collapse.Item header={tr("plugins.outlet.viewStack")} name="stack">
                  <pre style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: 12 }}>{stackLines.join("\n")}</pre>
                </Collapse.Item>
              </Collapse>
            )}
            <ActionBar
              left={<ActionButton onClick={() => void execute()}>{tr("plugins.outlet.retry")}</ActionButton>}
              right={error.includes("权限授权") || error.toLowerCase().includes("permission") ? <ActionButton variant="primary" onClick={openPluginDetail}>{tr("plugins.outlet.goAuthorize")}</ActionButton> : undefined}
            />
          </Space>
        </div>
      )}
    </div>
  );

  if (isActionSlot) {
    return (
      <section aria-label={item.title} className="plugin-action-slot">
        <Button disabled={busy} loading={busy} onClick={() => void execute()}>
          {busy ? tr("plugins.outlet.running") : item.title}
        </Button>
        {(error || output || missingAuth) && <div style={{ marginTop: 8 }}>{body}</div>}
      </section>
    );
  }

  return item.slot === "workbench.page" ? body : <Card title={item.title} size="small">{body}</Card>;
}

export function PluginOutlet({ slot, plugins, item }: { slot: Slot; plugins: Listing[]; item?: CorePluginItem }) {
  return targets(plugins, slot).map((target) => (
    <ExtensionView
      key={[target.pluginId, target.item.id, target.version, item?.id ?? "global"].join("/")}
      target={target}
      item={item}
    />
  ));
}
