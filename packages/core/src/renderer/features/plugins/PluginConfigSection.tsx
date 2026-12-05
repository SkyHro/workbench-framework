import { Card, Checkbox, Input, InputNumber, List, Space, Switch, Typography } from "@arco-design/web-react";
import type { PermissionKind, PermissionSpec, SettingField } from "@skyhro/workbench-plugin-sdk";
import { useEffect, useState } from "react";
import type { Listing } from "../../../main/plugins";
import { desk } from "../../app/bridge";
import { useT } from "../../app/i18n";
import { ActionBar, ActionButton } from "../../components/ActionBar";
import { Select } from "../../components/Select";
import { updateCatalog } from "./catalog-store";

export function PluginConfigSection({ listing, busy }: { listing: Listing; busy: boolean }) {
  const t = useT();
  const permissionLabels: Record<PermissionKind, string> = {
    "fs.read": t("plugins.perm.fsRead"),
    "fs.write": t("plugins.perm.fsWrite"),
    "process.exec": t("plugins.perm.processExec"),
    net: t("plugins.perm.net"),
    "workbench.write": t("plugins.perm.workbenchWrite"),
  };
  const manifest = listing.installed ?? listing.manifest;
  const permissions: PermissionSpec[] = manifest.permissions ?? [];
  const granted = new Set<PermissionKind>(listing.grantedPermissions ?? []);
  const schema: SettingField[] = manifest.settings ?? [];
  const [draft, setDraft] = useState<Record<string, string | number | boolean>>(listing.settings ?? {});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setDraft(listing.settings ?? {});
    setNotice("");
  }, [manifest.id, listing.settings]);

  async function togglePerm(kind: PermissionKind, next: boolean) {
    setSaving(true);
    setNotice("");
    try {
      await updateCatalog(() => (next ? desk.grantPluginPermissions(manifest.id, [kind]) : desk.revokePluginPermission(manifest.id, kind)));
    } finally {
      setSaving(false);
    }
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice("");
    try {
      await updateCatalog(() => desk.savePluginSettings(manifest.id, draft));
      setNotice(t("plugins.config.saved"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {manifest.runtime === "host" && permissions.length > 0 && (
        <Card title={<Typography.Title heading={5} style={{ margin: 0 }}>{t("plugins.config.hostPermsTitle")}</Typography.Title>} size="small">
          <Typography.Text type="secondary" style={{ display: "block", marginBottom: 10 }}>
            {t("plugins.config.hostPermsDesc")}
          </Typography.Text>
          <List
            dataSource={permissions}
            render={(perm) => {
              const on = granted.has(perm.kind);
              return (
                <List.Item
                  key={perm.kind + (perm.scope ?? "")}
                  actions={[
                    <Switch
                      key="sw"
                      aria-label={permissionLabels[perm.kind] ? `${permissionLabels[perm.kind]} (${perm.kind})` : perm.kind}
                      checked={on}
                      disabled={busy || saving}
                      onChange={(checked) => void togglePerm(perm.kind, checked)}
                    />,
                  ]}
                >
                  <List.Item.Meta
                    title={permissionLabels[perm.kind] ?? perm.kind}
                    description={
                      <Space direction="vertical" size={2}>
                        {perm.reason && <span>{perm.reason}</span>}
                        {perm.scope && <Typography.Text code>{t("plugins.config.scope", { scope: perm.scope })}</Typography.Text>}
                      </Space>
                    }
                  />
                </List.Item>
              );
            }}
          />
        </Card>
      )}
      {schema.length > 0 && (
        <Card title={<Typography.Title heading={5} style={{ margin: 0 }}>{t("plugins.config.settingsTitle")}</Typography.Title>} size="small">
          <form className="plugin-form" onSubmit={(e) => void saveSettings(e)}>
            <Space direction="vertical" size={12} style={{ width: "100%" }}>
              {schema.map((field) => (
                <label key={field.id} style={{ display: "grid", gap: 4 }}>
                  <span>{field.label}</span>
                  {field.description && <Typography.Text type="secondary" style={{ fontSize: 12 }}>{field.description}</Typography.Text>}
                  {field.type === "boolean" ? (
                    <Checkbox
                      checked={Boolean(draft[field.id])}
                      onChange={(checked) => setDraft((prev) => ({ ...prev, [field.id]: checked }))}
                    />
                  ) : field.type === "select" ? (
                    <Select
                      value={String(draft[field.id] ?? "")}
                      options={(field.options ?? []).map((opt) => ({ value: opt, label: opt }))}
                      onChange={(next) => setDraft((prev) => ({ ...prev, [field.id]: next }))}
                    />
                  ) : field.type === "number" ? (
                    <InputNumber
                      value={Number(draft[field.id] ?? 0)}
                      onChange={(val) => setDraft((prev) => ({ ...prev, [field.id]: Number(val ?? 0) }))}
                    />
                  ) : (
                    <Input
                      value={String(draft[field.id] ?? "")}
                      onChange={(val) => setDraft((prev) => ({ ...prev, [field.id]: val }))}
                    />
                  )}
                </label>
              ))}
              <ActionBar
                status={notice ? <Typography.Text type="secondary" role="status">{notice}</Typography.Text> : undefined}
                right={<ActionButton type="submit" variant="primary" disabled={busy || saving}>{t("plugins.config.save")}</ActionButton>}
              />
            </Space>
          </form>
        </Card>
      )}
    </>
  );
}
