import "@skyhro/workbench-core/style.css";
import { ActionBar, ActionButton, PageHeader, WorkbenchApp, desk } from "@skyhro/workbench-core/renderer";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

interface NoteItem {
  id: number;
  title: string;
  createdAt: string;
}

function NotesWorkspace({ page }: { page: string }) {
  const [notes, setNotes] = useState<NoteItem[]>([]);

  useEffect(() => {
    const refresh = () => void desk.invoke<NoteItem[]>("notes:list").then(setNotes);
    refresh();
    return desk.subscribe("notes:changed", refresh);
  }, []);

  if (page === "概览") {
    return (
      <div style={{ padding: "24px 32px" }}>
        <PageHeader title="工作区概览" />
        <p style={{ marginTop: 12, color: "var(--color-text-2)" }}>
          当前共有 {notes.length} 条记事。同一份 React + Node 代码可在 Electron 与纯 Web 下一致运行。
        </p>
      </div>
    );
  }

  return (
    <div style={{ padding: "24px 32px" }}>
      <PageHeader
        title="记事列表"
        extra={
          <ActionBar
            right={
              <ActionButton
                variant="primary"
                onClick={() => void desk.invoke("notes:add", `示例记录 ${new Date().toLocaleTimeString()}`)}
              >
                新增记录
              </ActionButton>
            }
          />
        }
      />
      <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
        {notes.map((item) => (
          <div
            key={item.id}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "12px 16px",
              borderRadius: 10,
              border: "1px solid var(--color-border-2)",
              background: "var(--color-bg-2)",
            }}
          >
            <div>
              <div style={{ fontWeight: 500 }}>{item.title}</div>
              <div style={{ fontSize: 12, color: "var(--color-text-3)" }}>{item.createdAt}</div>
            </div>
            <ActionButton variant="danger" size="small" onClick={() => void desk.invoke("notes:remove", item.id)}>
              删除
            </ActionButton>
          </div>
        ))}
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <WorkbenchApp
    config={{
      defaultPage: "概览",
      navItems: [
        {
          id: "work",
          label: "工作台",
          icon: () => <span style={{ fontSize: 14 }}>⌘</span>,
          defaultPage: "概览",
          subpages: [
            { id: "概览", label: "工作区概览" },
            { id: "记事列表", label: "记事列表" },
          ],
          render: ({ page }) => <NotesWorkspace page={page} />,
        },
      ],
    }}
  />,
);
