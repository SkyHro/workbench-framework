import { Button, InputNumber, Switch } from "@arco-design/web-react";
import { Globe, LayoutPanelLeft } from "lucide-react";
import {
  HISTORY_LIMIT_MAX,
  HISTORY_LIMIT_MIN,
  type HistoryMode,
  type WorkbenchSettingSectionId,
} from "../../shared/workbench-settings";
import type { Listing } from "../../main/plugins";
import { Select } from "../components/Select";
import { SettingsThemePicker } from "./SettingsThemePicker";
import { useT } from "./i18n";
import type { LocaleOption } from "./useLocaleEffects";

interface SettingsPanelsProps {
  activeSection: WorkbenchSettingSectionId;
  historyMode: HistoryMode;
  draftLimit: number;
  dark: boolean;
  fold: boolean;
  localeValue: string;
  localeOptions: LocaleOption[];
  plugins: Listing[];
  onCloseModal: () => void;
  onHistoryModeChange: (mode: HistoryMode) => void;
  onDraftLimitChange: (value: number) => void;
  onCommitLimit: (raw: number | undefined) => void;
  onDarkChange: (dark: boolean) => void;
  onFoldChange: (fold: boolean) => void;
  onLocaleChange: (locale: string) => void;
}

export function SettingsPanels({
  activeSection,
  historyMode,
  draftLimit,
  dark,
  fold,
  localeValue,
  localeOptions,
  plugins,
  onCloseModal,
  onHistoryModeChange,
  onDraftLimitChange,
  onCommitLimit,
  onDarkChange,
  onFoldChange,
  onLocaleChange,
}: SettingsPanelsProps) {
  const t = useT();
  if (activeSection === "navigation") {
    return (
      <>
        <div className="settings-group">
          <div className="settings-group-title">{t("settings.historyMode.title")}</div>
          <div
            className="settings-choice-grid"
            role="radiogroup"
            aria-label={t("settings.historyMode.title")}
          >
            <Button
              type={historyMode === "global" ? "outline" : "secondary"}
              role="radio"
              aria-checked={historyMode === "global"}
              className={`settings-choice-card${historyMode === "global" ? " is-selected" : ""}`}
              onClick={() => onHistoryModeChange("global")}
            >
              <div className="settings-choice-head">
                <Globe size={16} />
                <span>{t("settings.historyMode.global")}</span>
              </div>
              <div className="settings-choice-desc">{t("settings.historyMode.globalDesc")}</div>
            </Button>
            <Button
              type={historyMode === "per-page" ? "outline" : "secondary"}
              role="radio"
              aria-checked={historyMode === "per-page"}
              className={`settings-choice-card${historyMode === "per-page" ? " is-selected" : ""}`}
              onClick={() => onHistoryModeChange("per-page")}
            >
              <div className="settings-choice-head">
                <LayoutPanelLeft size={16} />
                <span>{t("settings.historyMode.perPage")}</span>
              </div>
              <div className="settings-choice-desc">{t("settings.historyMode.perPageDesc")}</div>
            </Button>
          </div>
          <div className="settings-group-hint">{t("settings.historyMode.hint")}</div>
        </div>

        <div className="settings-group">
          <div className="settings-group-title">{t("settings.historyLimit.title")}</div>
          <div className="settings-card-list">
            <div className="settings-row">
              <div className="settings-row-info">
                <div className="settings-row-label">{t("settings.historyLimit.label")}</div>
                <div className="settings-row-desc">
                  {t("settings.historyLimit.desc", { min: HISTORY_LIMIT_MIN, max: HISTORY_LIMIT_MAX })}
                </div>
              </div>
              <InputNumber
                size="small"
                className="settings-limit-input"
                aria-label={t("settings.historyLimit.title")}
                min={HISTORY_LIMIT_MIN}
                max={HISTORY_LIMIT_MAX}
                step={5}
                precision={0}
                suffix={t("settings.historyLimit.suffix")}
                value={draftLimit}
                onChange={(val) => {
                  if (typeof val !== "number" || !Number.isFinite(val)) return;
                  onDraftLimitChange(val);
                }}
                onBlur={() => onCommitLimit(draftLimit)}
                onKeyDown={(e) => {
                  if ("key" in e && e.key === "Enter") onCommitLimit(draftLimit);
                }}
              />
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="stack-16">
      <div className="settings-group">
        <div className="settings-group-title">{t("settings.appearance.groupTitle")}</div>
        <div className="settings-card-list">
          <div className="settings-row">
            <div className="settings-row-info">
              <div className="settings-row-label">{t("settings.dark.title")}</div>
              <div className="settings-row-desc">{t("settings.dark.desc")}</div>
            </div>
            <Switch aria-label={t("settings.dark.title")} checked={dark} onChange={onDarkChange} />
          </div>
          <div className="settings-row">
            <div className="settings-row-info">
              <div className="settings-row-label">{t("settings.fold.title")}</div>
              <div className="settings-row-desc">{t("settings.fold.desc")}</div>
            </div>
            <Switch aria-label={t("settings.fold.title")} checked={fold} onChange={onFoldChange} />
          </div>
          <div className="settings-row">
            <div className="settings-row-info">
              <div className="settings-row-label">{t("settings.locale.title")}</div>
              <div className="settings-row-desc">{t("settings.locale.desc")}</div>
            </div>
            <div style={{ minWidth: 220 }}>
              <Select
                aria-label={t("settings.locale.title")}
                value={localeValue}
                options={localeOptions}
                onChange={onLocaleChange}
              />
            </div>
          </div>
        </div>
        <div className="settings-group-hint">{t("settings.locale.hint")}</div>
      </div>

      <SettingsThemePicker plugins={plugins} onCloseModal={onCloseModal} />
    </div>
  );
}
