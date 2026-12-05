import "@arco-design/web-react/es/_util/react-19-adapter";
import "@arco-design/web-react/dist/css/arco.css";
import "@skyhro/workbench-core/style.css";
import "./style.css";
import {
  WorkbenchApp,
  desk,
  reportError,
  t,
  useNavigationStore,
  type WorkbenchAppConfig,
} from "@skyhro/workbench-core/renderer";
import { LayoutGrid } from "lucide-react";
import { createRoot } from "react-dom/client";
import { desktopMessages } from "../shared/messages";
import { WorkspacePage } from "./features/workspace/WorkspacePage";
import { refreshWorkspace, useWorkspace } from "./features/workspace/workspace-store";

const appConfig: WorkbenchAppConfig = {
  defaultPage: "工作区概览",
  extraMessages: desktopMessages,
  navItems: [
    {
      id: "工作台",
      label: "app.nav.workspace",
      icon: LayoutGrid,
      defaultPage: "工作区概览",
      subpages: [
        { id: "工作区概览", label: "app.nav.overview" },
        { id: "示例列表", label: "app.nav.items", count: () => useWorkspace.getState().items.length, subscribe: (fn) => useWorkspace.subscribe(fn) },
      ],
      render: ({ page, nav }) => (
        <WorkspacePage page={page === "示例列表" ? "示例列表" : "工作区概览"} nav={nav} notices={null} />
      ),
    },
  ],
  searchEntries: () => {
    const store = useNavigationStore.getState();
    const pageKind = t("app.quickSearch.kind.page");
    const items = useWorkspace.getState().items;
    return [
      { id: "nav:overview", label: t("app.nav.overview"), hint: t("app.quickSearch.page.overviewHint"), kind: pageKind, keywords: "工作区 概览 首页 workspace overview home", action: () => { store.setSelected(""); store.setPage("工作区概览"); } },
      { id: "nav:items", label: t("app.nav.items"), hint: t("app.quickSearch.page.itemsHint"), kind: pageKind, keywords: "示例列表 条目 items list", action: () => { store.setSelected(""); store.setPage("示例列表"); } },
      ...items.map((item) => ({
        id: `item:${item.id}`,
        label: item.name,
        hint: `${item.category}${item.tags.length ? " · " + item.tags.join(", ") : ""}`,
        kind: t("app.quickSearch.kind.item"),
        keywords: `${item.name} ${item.category} ${item.description} ${item.tags.join(" ")}`,
        action: () => { store.setPage("示例列表"); store.setSelected(item.id); },
      })),
    ];
  },
  onInit: () => {
    void refreshWorkspace();
    const offChanged = desk.subscribe("workspaceChanged", () => void refreshWorkspace());
    const unsubError = useWorkspace.subscribe((state, prev) => {
      if (state.error && state.error !== prev.error) reportError("workspace.load", state.error);
    });
    return () => { offChanged(); unsubError(); };
  },
  onNavigate: () => { useWorkspace.setState({ error: "" }); },
  onExtensionRefresh: () => refreshWorkspace(),
};

createRoot(document.getElementById("root")!).render(<WorkbenchApp config={appConfig} />);
