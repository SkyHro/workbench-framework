import { Card, Typography } from "@arco-design/web-react";
import type { LocalePack } from "../../../main/plugins";
import { activeLocaleVariantOf } from "../../../shared/i18n";
import { useT } from "../../app/i18n";
import { Select } from "../../components/Select";

interface PluginLocaleCardProps {
  pack: LocalePack;
  disabled: boolean;
  onSelectLocale: (locale: string) => void;
}

const SAMPLE_KEYS = ["app.nav.marketplace", "app.rail.settings", "settings.locale.title"] as const;

export function PluginLocaleCard({ pack, disabled, onSelectLocale }: PluginLocaleCardProps) {
  const t = useT();
  const active = activeLocaleVariantOf(pack);
  const messageCount = active ? Object.keys(active.messages).length : 0;

  return (
    <Card title={t("plugins.details.localesTitle")} size="small">
      <div className="stack-10">
        <label style={{ display: "grid", gap: 6, maxWidth: 280 }}>
          <span>{t("plugins.details.localeChoice")}</span>
          <Select
            aria-label={t("plugins.details.localeChoice")}
            disabled={disabled}
            value={active?.locale ?? pack.locales[0]?.locale ?? ""}
            options={pack.locales.map((v) => ({ value: v.locale, label: `${v.label} (${v.locale})` }))}
            onChange={onSelectLocale}
          />
        </label>
        {active && (
          <>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {t("plugins.details.localeDirection", {
                dir: active.dir ?? "ltr",
                count: messageCount,
              })}
            </Typography.Text>
            <div className="workbench-status-card" style={{ background: "var(--color-fill-1)", display: "grid", gap: 4 }}>
              <Typography.Text style={{ fontSize: 12, fontWeight: 500 }}>
                {t("plugins.details.localePreviewTitle")}
              </Typography.Text>
              {SAMPLE_KEYS.map((key) => {
                const sampleValue = active.messages[key];
                if (!sampleValue) return null;
                return (
                  <Typography.Text key={key} code style={{ fontSize: 12 }}>
                    {key} → {sampleValue}
                  </Typography.Text>
                );
              })}
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
