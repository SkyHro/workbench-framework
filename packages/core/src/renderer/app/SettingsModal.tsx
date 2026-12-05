import { Button, Modal } from "@arco-design/web-react";
import { Compass, Download, Palette, RotateCcw, Upload, X } from "lucide-react";
import { useEffect, useState } from "react";
import {
  HISTORY_LIMIT_MAX,
  HISTORY_LIMIT_MIN,
  WORKBENCH_SETTING_SECTIONS,
  clampHistoryLimit,
  type WorkbenchSettingSectionId,
} from "../../shared/workbench-settings";
import { useCatalog } from "../features/plugins/catalog-store";
import { SettingsPanels } from "./SettingsPanels";
import { setSidebarFold, setThemeDark, useAppearance } from "./appearance-store";
import { useT } from "./i18n";
import { useNavigationStore } from "./navigation-store";
import { applyLocalePreference, getActiveLocaleChoiceValue, listLocaleOptions } from "./useLocaleEffects";
import {
  exportWorkbenchSettingsFile,
  importWorkbenchSettingsFile,
  resetWorkbenchSettings,
} from "./workbench-settings-actions";

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
}

const SECTION_ICONS: Record<WorkbenchSettingSectionId, typeof Compass> = {
  navigation: Compass,
  appearance: Palette,
};

export function SettingsModal({ visible, onClose }: SettingsModalProps) {
  const historyMode = useNavigationStore((state) => state.historyState.mode);
  const historyLimit = useNavigationStore((state) => state.historyState.limit);
  const setHistoryMode = useNavigationStore((state) => state.setHistoryMode);
  const setHistoryLimit = useNavigationStore((state) => state.setHistoryLimit);
  const dark = useAppearance((state) => state.dark);
  const fold = useAppearance((state) => state.fold);
  const plugins = useCatalog((state) => state.plugins);
  const t = useT();
  const localeValue = getActiveLocaleChoiceValue(plugins);
  const localeOptions = listLocaleOptions(plugins);
  const [activeSection, setActiveSection] = useState<WorkbenchSettingSectionId>("navigation");
  const [draftLimit, setDraftLimit] = useState<number>(historyLimit);
  const [busyAction, setBusyAction] = useState<"export" | "import" | null>(null);

  useEffect(() => {
    setDraftLimit(historyLimit);
    if (visible) setActiveSection("navigation");
  }, [historyLimit, visible]);

  function commitLimit(raw: number | undefined) {
    const next = clampHistoryLimit(raw ?? historyLimit);
    setDraftLimit(next);
    setHistoryLimit(next);
  }

  function handleDraftLimitChange(val: number) {
    setDraftLimit(val);
    if (Number.isInteger(val) && val >= HISTORY_LIMIT_MIN && val <= HISTORY_LIMIT_MAX) {
      setHistoryLimit(val);
    }
  }

  async function handleExport() {
    if (busyAction) return;
    commitLimit(draftLimit);
    setBusyAction("export");
    try {
      await exportWorkbenchSettingsFile();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleImport() {
    if (busyAction) return;
    setBusyAction("import");
    try {
      const ok = await importWorkbenchSettingsFile();
      if (ok) setDraftLimit(useNavigationStore.getState().historyState.limit);
    } finally {
      setBusyAction(null);
    }
  }

  function handleReset() {
    if (busyAction) return;
    resetWorkbenchSettings();
    setDraftLimit(useNavigationStore.getState().historyState.limit);
  }

  const currentSection =
    WORKBENCH_SETTING_SECTIONS.find((section) => section.id === activeSection) ?? WORKBENCH_SETTING_SECTIONS[0];
  const sectionTitle =
    currentSection.id === "navigation" ? t("settings.section.navigation.title") : t("settings.section.appearance.title");
  const sectionDesc =
    currentSection.id === "navigation" ? t("settings.section.navigation.desc") : t("settings.section.appearance.desc");

  return (
    <Modal
      visible={visible}
      title={t("settings.modalTitle")}
      footer={null}
      closable={false}
      onCancel={onClose}
      className="workbench-settings-modal"
      style={{ width: 920, maxWidth: "calc(100vw - 48px)" }}
      unmountOnExit
    >
      <div className="settings-shell">
        <div className="settings-sidebar">
          <div className="settings-sidebar-heading">{t("settings.sidebarHeading")}</div>
          <div className="settings-nav-list" role="tablist" aria-label={t("settings.navAria")} aria-orientation="vertical">
            {WORKBENCH_SETTING_SECTIONS.map((section) => {
              const Icon = SECTION_ICONS[section.id];
              const selected = section.id === activeSection;
              const label =
                section.id === "navigation" ? t("settings.section.navigation.title") : t("settings.section.appearance.title");
              return (
                <Button
                  key={section.id}
                  type={selected ? "secondary" : "text"}
                  long
                  size="small"
                  role="tab"
                  aria-selected={selected}
                  icon={<Icon size={15} />}
                  className={`settings-nav-item${selected ? " is-active" : ""}`}
                  onClick={() => setActiveSection(section.id)}
                >
                  {label}
                </Button>
              );
            })}
          </div>
          <div className="settings-sidebar-footer">
            <Button
              type="text"
              long
              size="small"
              icon={<Download size={14} />}
              className="settings-sidebar-action"
              disabled={busyAction !== null}
              onClick={() => void handleExport()}
            >
              {t("settings.export")}
            </Button>
            <Button
              type="text"
              long
              size="small"
              icon={<Upload size={14} />}
              className="settings-sidebar-action"
              disabled={busyAction !== null}
              onClick={() => void handleImport()}
            >
              {t("settings.import")}
            </Button>
            <Button
              type="text"
              long
              size="small"
              icon={<RotateCcw size={14} />}
              className="settings-sidebar-action"
              disabled={busyAction !== null}
              onClick={handleReset}
            >
              {t("settings.reset")}
            </Button>
          </div>
        </div>

        <div className="settings-main" role="tabpanel" aria-label={sectionTitle}>
          <Button
            type="text"
            size="small"
            shape="circle"
            icon={<X size={16} />}
            className="settings-close-btn"
            aria-label={t("settings.closeAria")}
            onClick={onClose}
          />

          <div className="settings-pane-header">
            <div className="settings-pane-title">{sectionTitle}</div>
            <div className="settings-pane-desc">{sectionDesc}</div>
          </div>

          <SettingsPanels
            activeSection={activeSection}
            historyMode={historyMode}
            draftLimit={draftLimit}
            dark={dark}
            fold={fold}
            localeValue={localeValue}
            localeOptions={localeOptions}
            plugins={plugins}
            onCloseModal={onClose}
            onHistoryModeChange={setHistoryMode}
            onDraftLimitChange={handleDraftLimitChange}
            onCommitLimit={commitLimit}
            onDarkChange={setThemeDark}
            onFoldChange={setSidebarFold}
            onLocaleChange={(val) => void applyLocalePreference(val)}
          />
        </div>
      </div>
    </Modal>
  );
}
