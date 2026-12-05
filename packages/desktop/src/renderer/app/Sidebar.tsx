import type { Page } from "./navigation";
import { useT } from "./i18n";
import { IconRail } from "./IconRail";
import { SecondarySidebar } from "./SecondarySidebar";

interface SidebarProps {
  nav: (page: Page) => void;
  secondaryExpanded: boolean;
  onOpenSearch: () => void;
  onOpenSettings: () => void;
}

export function Sidebar({ nav, secondaryExpanded, onOpenSearch, onOpenSettings }: SidebarProps) {
  const t = useT();
  return (
    <aside className={`workbench-aside${secondaryExpanded ? " is-expanded" : " is-collapsed"}`} aria-label={t("app.sidebarNavAria")}>
      <div className="workbench-sidebar-cols">
        <IconRail nav={nav} onOpenSettings={onOpenSettings} />
        {secondaryExpanded && (
          <>
            <div className="rail-vertical-divider" role="separator" aria-orientation="vertical" />
            <SecondarySidebar onOpenSearch={onOpenSearch} />
          </>
        )}
      </div>
    </aside>
  );
}
