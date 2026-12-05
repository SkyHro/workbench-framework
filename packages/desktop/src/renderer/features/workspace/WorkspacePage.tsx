import { Button, Card, Empty, Input, List, Popconfirm, Space, Tag, Typography } from "@arco-design/web-react";
import { ArrowLeft, Layers, Plus, Puzzle, RefreshCw, Search, Trash2 } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import type { Page } from "../../app/navigation";
import { useT } from "../../app/i18n";
import { guardNavigation, useNavigationStore } from "../../app/navigation-store";
import { ActionBar, ActionButton } from "../../components/ActionBar";
import { SubpageLayout } from "../../components/SubpageLayout";
import { PluginOutlet } from "../plugins/PluginOutlet";
import { useCatalog } from "../plugins/catalog-store";
import { reportError } from "../support/error-reporter";
import { CreateItemModal } from "./CreateItemModal";
import { deleteWorkspaceItem, refreshWorkspace, useWorkspace } from "./workspace-store";

export function WorkspacePage({
  page,
  nav,
  notices,
}: {
  page: "工作区概览" | "示例列表";
  nav: (page: Page) => void;
  notices: ReactNode;
}) {
  const t = useT();
  const items = useWorkspace((state) => state.items);
  const busy = useWorkspace((state) => state.busy);
  const plugins = useCatalog((state) => state.plugins);
  const selectedId = useNavigationStore((state) => state.selected);
  const setSelected = useNavigationStore((state) => state.setSelected);
  const setPage = useNavigationStore((state) => state.setPage);
  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const selectedItem = items.find((item) => item.id === selectedId) ?? null;
  const enabledExtensions = plugins.filter((p) => p.enabled && p.installed?.kind === "extension").length;
  const categoriesCount = useMemo(() => new Set(items.map((item) => item.category)).size, [items]);
  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      [item.name, item.category, item.description, ...item.tags].join(" ").toLowerCase().includes(q),
    );
  }, [items, query]);

  async function removeItem(id: string) {
    try {
      await deleteWorkspaceItem(id);
      if (selectedId === id) setSelected("");
    } catch (error) {
      reportError("workspace.delete", error);
    }
  }

  let content: ReactNode;
  if (page === "工作区概览") {
    content = (
      <div className="stack-14">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
          <Card size="small">
            <Typography.Text type="secondary">{t("workspace.metric.items")}</Typography.Text>
            <Typography.Title heading={3} style={{ margin: "6px 0 0" }}>{items.length}</Typography.Title>
          </Card>
          <Card size="small">
            <Typography.Text type="secondary">{t("workspace.metric.categories")}</Typography.Text>
            <Typography.Title heading={3} style={{ margin: "6px 0 0" }}>{categoriesCount}</Typography.Title>
          </Card>
          <Card size="small">
            <Typography.Text type="secondary">{t("workspace.metric.extensions")}</Typography.Text>
            <Typography.Title heading={3} style={{ margin: "6px 0 0" }}>{enabledExtensions}</Typography.Title>
          </Card>
        </div>

        <PluginOutlet slot="workspace.overview" plugins={plugins} />

        <Card title={t("workspace.guide.title")} size="small">
          <div className="stack-10">
            <Typography.Paragraph style={{ margin: 0 }}>
              {t("workspace.guide.desc")}
            </Typography.Paragraph>
            <Space wrap>
              <Button type="primary" icon={<Layers size={14} />} onClick={() => guardNavigation(() => setPage("示例列表"))}>
                {t("workspace.guide.openItems")}
              </Button>
              <Button icon={<Puzzle size={14} />} onClick={() => nav("插件市场")}>
                {t("workspace.guide.openMarket")}
              </Button>
            </Space>
          </div>
        </Card>
      </div>
    );
  } else if (selectedItem) {
    content = (
      <div className="stack-14">
        <Button
          type="text"
          icon={<ArrowLeft size={14} />}
          onClick={() => guardNavigation(() => setSelected(""))}
          style={{ alignSelf: "flex-start", paddingLeft: 0 }}
        >
          {t("workspace.items.back")}
        </Button>
        <Card>
          <div className="stack-12">
            <Space size={8} wrap>
              <Typography.Title heading={4} style={{ margin: 0 }}>{selectedItem.name}</Typography.Title>
              <Tag color="arcoblue">{selectedItem.category}</Tag>
              {selectedItem.tags.map((tag) => (
                <Tag key={tag} size="small">{tag}</Tag>
              ))}
            </Space>
            <Typography.Paragraph style={{ margin: 0 }}>
              {selectedItem.description || t("workspace.items.noDesc")}
            </Typography.Paragraph>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {t("workspace.items.updatedAt", { time: new Date(selectedItem.updatedAt).toLocaleString() })}
            </Typography.Text>
            <PluginOutlet slot="item.actions" plugins={plugins} item={selectedItem} />
          </div>
        </Card>
        <PluginOutlet slot="item.detail" plugins={plugins} item={selectedItem} />
      </div>
    );
  } else {
    content = (
      <div className="stack-14">
        <ActionBar
          left={
            <Input
              allowClear
              prefix={<Search size={14} />}
              placeholder={t("workspace.items.searchPlaceholder")}
              value={query}
              onChange={setQuery}
              style={{ width: 260 }}
            />
          }
          right={
            <Space size={8}>
              <ActionButton icon={<RefreshCw size={14} />} loading={busy} onClick={() => void refreshWorkspace()}>
                {t("workspace.actions.refresh")}
              </ActionButton>
              <ActionButton variant="primary" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>
                {t("workspace.actions.newItem")}
              </ActionButton>
            </Space>
          }
        />
        {!filteredItems.length ? (
          <Empty description={t("workspace.items.empty")} />
        ) : (
          <List
            dataSource={filteredItems}
            render={(item) => (
              <List.Item
                key={item.id}
                actions={[
                  <Popconfirm
                    key="del"
                    title={t("workspace.items.deleteConfirm")}
                    onOk={() => void removeItem(item.id)}
                  >
                    <Button type="text" status="danger" size="small" icon={<Trash2 size={14} />} aria-label={t("workspace.items.deleteAria")} />
                  </Popconfirm>,
                ]}
              >
                <Button
                  type="text"
                  long
                  style={{ height: "auto", padding: "6px 4px", textAlign: "left", justifyContent: "space-between" }}
                  onClick={() => guardNavigation(() => setSelected(item.id))}
                >
                  <Space direction="vertical" size={4} style={{ alignItems: "flex-start" }}>
                    <Space size={8} wrap>
                      <strong>{item.name}</strong>
                      <Tag size="small" color="arcoblue">{item.category}</Tag>
                    </Space>
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {item.description || t("workspace.items.noDesc")}
                    </Typography.Text>
                  </Space>
                </Button>
              </List.Item>
            )}
          />
        )}
      </div>
    );
  }

  return (
    <SubpageLayout
      group={t("app.nav.workspace")}
      items={[
        { name: "工作区概览", label: t("app.nav.overview") },
        { name: "示例列表", label: t("app.nav.items"), count: items.length },
      ]}
      active={page}
      onChange={(next) => guardNavigation(() => {
        setSelected("");
        setPage(next);
      })}
    >
      {notices}
      {content}
      <CreateItemModal visible={createOpen} onClose={() => setCreateOpen(false)} />
    </SubpageLayout>
  );
}
