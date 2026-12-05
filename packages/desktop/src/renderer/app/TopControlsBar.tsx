import { Button } from "@arco-design/web-react";
import { ChevronLeft, ChevronRight, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { ActionTooltip } from "./ActionTooltip";
import { useT } from "./i18n";

interface TopControlsBarProps {
  canToggleSecondary: boolean;
  secondaryExpanded: boolean;
  onToggleSecondary: () => void;
  canBack: boolean;
  canForward: boolean;
  onBack: () => void;
  onForward: () => void;
}

export function TopControlsBar({
  canToggleSecondary,
  secondaryExpanded,
  onToggleSecondary,
  canBack,
  canForward,
  onBack,
  onForward,
}: TopControlsBarProps) {
  const t = useT();
  const toggleLabel = secondaryExpanded ? t("app.top.collapseSidebar") : t("app.top.expandSidebar");
  const toggleHint = !canToggleSecondary ? t("app.top.noSecondaryMenu") : toggleLabel;

  return (
    <div className="workbench-top-controls">
      <ActionTooltip content={toggleHint} position="bottom">
        <Button
          type="text"
          size="small"
          className="sider-collapse-btn"
          disabled={!canToggleSecondary}
          aria-expanded={secondaryExpanded}
          aria-label={toggleLabel}
          icon={secondaryExpanded ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
          onClick={onToggleSecondary}
        />
      </ActionTooltip>
      <div className="history-nav-group" role="group" aria-label={t("app.top.historyNavAria")}>
        <ActionTooltip content={t("app.top.back")} position="bottom">
          <Button
            type="text"
            size="small"
            className="history-nav-btn"
            disabled={!canBack}
            aria-label={t("app.top.back")}
            icon={<ChevronLeft size={16} />}
            onClick={onBack}
          />
        </ActionTooltip>
        <ActionTooltip content={t("app.top.forward")} position="bottom">
          <Button
            type="text"
            size="small"
            className="history-nav-btn"
            disabled={!canForward}
            aria-label={t("app.top.forward")}
            icon={<ChevronRight size={16} />}
            onClick={onForward}
          />
        </ActionTooltip>
      </div>
    </div>
  );
}
