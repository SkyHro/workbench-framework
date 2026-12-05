import { Button, Card, Typography } from "@arco-design/web-react";
import { Check } from "lucide-react";
import type { Palette, Theme } from "../../../main/plugins";
import { useT, type TranslationKey } from "../../app/i18n";

const PALETTE_KEYS: Array<{ key: keyof Palette; labelKey: TranslationKey }> = [
  { key: "bg", labelKey: "plugins.details.tokenBg" },
  { key: "panel", labelKey: "plugins.details.tokenPanel" },
  { key: "fg", labelKey: "plugins.details.tokenFg" },
  { key: "muted", labelKey: "plugins.details.tokenMuted" },
  { key: "accent", labelKey: "plugins.details.tokenAccent" },
  { key: "line", labelKey: "plugins.details.tokenLine" },
];

export function ThemePaletteCard({
  colors,
  disabled,
  onSelectVariant,
}: {
  colors: Theme;
  disabled: boolean;
  onSelectVariant: (variantName: string) => void;
}) {
  const t = useT();
  const activeName = colors.selected ?? colors.variants?.[0]?.name ?? "";

  return (
    <Card title={t("plugins.details.swatchesTitle")} size="small">
      <div className="stack-14">
        {colors.variants && colors.variants.length > 0 && (
          <div className="stack-8">
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {t("plugins.details.paletteScheme")}
            </Typography.Text>
            <div
              className="theme-variant-grid"
              role="radiogroup"
              aria-label={t("plugins.details.paletteScheme")}
            >
              {colors.variants.map((variant) => {
                const selected = variant.name === activeName;
                return (
                  <Button
                    key={variant.name}
                    type={selected ? "outline" : "secondary"}
                    role="radio"
                    aria-checked={selected}
                    disabled={disabled}
                    className={`theme-variant-card${selected ? " is-selected" : ""}`}
                    onClick={() => onSelectVariant(variant.name)}
                  >
                    <div className="theme-variant-head">
                      <span>{variant.name}</span>
                      {selected && (
                        <span
                          className="theme-variant-check"
                          style={{ backgroundColor: variant.light.accent }}
                          aria-hidden="true"
                        >
                          <Check size={11} strokeWidth={2.8} />
                        </span>
                      )}
                    </div>
                    <div className="theme-variant-bars" aria-hidden="true">
                      <span className="theme-variant-strip" title={t("plugins.details.light")}>
                        <i style={{ backgroundColor: variant.light.bg }} />
                        <i style={{ backgroundColor: variant.light.panel }} />
                        <i style={{ backgroundColor: variant.light.accent }} />
                      </span>
                      <span className="theme-variant-strip" title={t("plugins.details.dark")}>
                        <i style={{ backgroundColor: variant.dark.bg }} />
                        <i style={{ backgroundColor: variant.dark.panel }} />
                        <i style={{ backgroundColor: variant.dark.accent }} />
                      </span>
                    </div>
                  </Button>
                );
              })}
            </div>
          </div>
        )}

        <div className="theme-swatches-section">
          {(["light", "dark"] as const).map((mode) => (
            <div className="swatches" key={mode}>
              <span className="swatches-mode-label">
                {mode === "light" ? t("plugins.details.light") : t("plugins.details.dark")}
              </span>
              {PALETTE_KEYS.map(({ key, labelKey }) => {
                const color = colors[mode][key];
                const label = t(labelKey);
                return (
                  <span key={key} className="swatch-chip" title={`${label} (${key}): ${color}`}>
                    <i className="swatch-dot" style={{ backgroundColor: color }} />
                    <span>{label}</span>
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
