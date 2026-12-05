import { Button, Space } from "@arco-design/web-react";
import { Check, Palette } from "lucide-react";
import { useState } from "react";
import type { Listing } from "../../main/plugins";
import { updateCatalog } from "../features/plugins/catalog-store";
import { reportError } from "../features/support/error-reporter";
import { desk } from "./bridge";
import { useT } from "./i18n";
import { guardNavigation, useNavigationStore } from "./navigation-store";

interface SchemeOption {
  key: string;
  label: string;
  colors: [string, string];
  selected: boolean;
  onSelect: () => Promise<void>;
}

export function SettingsThemePicker({
  plugins,
  onCloseModal,
}: {
  plugins: Listing[];
  onCloseModal: () => void;
}) {
  const t = useT();
  const [busy, setBusy] = useState(false);

  const activeTheme = plugins.find((p) => p.enabled && p.installed?.kind === "appearance.theme");
  const installedThemes = plugins.filter(
    (p) => p.installed?.kind === "appearance.theme" && p.installedCompatible,
  );
  const marketTheme = plugins.find(
    (p) => p.manifest.kind === "appearance.theme" && p.available && p.compatible && !p.installed,
  );

  async function runAction(fn: () => Promise<Listing[]>) {
    setBusy(true);
    try {
      await updateCatalog(fn);
    } catch (error) {
      reportError("settings.theme", error);
    } finally {
      setBusy(false);
    }
  }

  const options: SchemeOption[] = [
    {
      key: "monochrome",
      label: t("settings.theme.monochrome"),
      colors: ["#f5f5f5", "#18181b"],
      selected: !activeTheme,
      onSelect: async () => {
        if (!activeTheme) return;
        await runAction(() => desk.changePlugin(activeTheme.manifest.id, "disable"));
      },
    },
  ];

  for (const row of installedThemes) {
    const theme = row.installed;
    if (!theme || theme.kind !== "appearance.theme") continue;
    if (theme.variants?.length) {
      const currentName = theme.selected ?? theme.variants[0].name;
      for (const variant of theme.variants) {
        options.push({
          key: `${theme.id}::${variant.name}`,
          label: variant.name,
          colors: [variant.light.panel, variant.light.accent],
          selected: row.enabled && currentName === variant.name,
          onSelect: () => runAction(() => desk.changePlugin(theme.id, row.enabled ? "select" : "enable", variant.name)),
        });
      }
    } else {
      options.push({
        key: theme.id,
        label: theme.name,
        colors: [theme.light.panel, theme.light.accent],
        selected: row.enabled,
        onSelect: () => runAction(() => desk.changePlugin(theme.id, "enable")),
      });
    }
  }

  function openThemeMarket() {
    onCloseModal();
    guardNavigation(() => {
      const nav = useNavigationStore.getState();
      nav.navigate("插件市场");
      nav.selectMarketCategory("appearance.theme");
    });
  }

  return (
    <div className="settings-group">
      <div className="settings-group-title">{t("settings.theme.groupTitle")}</div>
      <div className="settings-theme-grid" role="radiogroup" aria-label={t("settings.theme.groupTitle")}>
        {options.map((opt) => (
          <Button
            key={opt.key}
            type={opt.selected ? "outline" : "secondary"}
            role="radio"
            aria-checked={opt.selected}
            disabled={busy}
            className={`settings-theme-chip${opt.selected ? " is-selected" : ""}`}
            onClick={() => void opt.onSelect()}
          >
            <span className="settings-theme-dots" aria-hidden="true">
              <i style={{ backgroundColor: opt.colors[0] }} />
              <i style={{ backgroundColor: opt.colors[1] }} />
            </span>
            <span className="settings-theme-name">{opt.label}</span>
            {opt.selected && <Check size={13} />}
          </Button>
        ))}
      </div>
      {installedThemes.length === 0 && marketTheme && (
        <div className="settings-theme-install-box">
          <span className="settings-row-desc">{t("settings.theme.installPrompt", { name: marketTheme.manifest.name })}</span>
          <Space size={8}>
            <Button size="mini" onClick={openThemeMarket}>{t("settings.theme.browseMarket")}</Button>
            <Button
              size="mini"
              type="primary"
              icon={<Palette size={12} />}
              loading={busy}
              onClick={() => void runAction(() => desk.changePlugin(marketTheme.manifest.id, "install"))}
            >
              {t("settings.theme.installNow")}
            </Button>
          </Space>
        </div>
      )}
    </div>
  );
}
