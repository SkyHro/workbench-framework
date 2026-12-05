import {
  Card, Checkbox, Collapse, Descriptions, Input, InputNumber, Space, Statistic, Table, Tag, Typography,
} from "@arco-design/web-react";
import type { StructuredBlock, StructuredView } from "@skyhro/workbench-plugin-sdk";
import { useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ActionBar, ActionButton } from "../../components/ActionBar";
import { Select } from "../../components/Select";
import { t } from "../../app/i18n";

export interface ViewInteractionHandlers {
  busy?: boolean;
  onCallback: (actionId: string, formValues?: Record<string, string | number | boolean>) => void;
  onExport?: () => void;
  onNavigate?: (target: string) => void;
}

const TONE_COLOR: Record<string, string> = {
  info: "arcoblue",
  success: "green",
  warn: "orangered",
  danger: "red",
};

function FormBlock({ block, handlers }: { block: Extract<StructuredBlock, { kind: "form" }>; handlers: ViewInteractionHandlers }) {
  const [values, setValues] = useState<Record<string, string | number | boolean>>(() =>
    Object.fromEntries(block.fields.map((f) => [f.id, f.defaultValue ?? (f.type === "boolean" ? false : f.type === "number" ? 0 : (f.options?.[0] ?? ""))])),
  );
  return (
    <form
      className="plugin-form"
      onSubmit={(e) => {
        e.preventDefault();
        handlers.onCallback(block.id, values);
      }}
    >
      <Space direction="vertical" size={10} style={{ width: "100%" }}>
        {block.fields.map((f) => (
          <label key={f.id} style={{ display: "grid", gap: 4 }}>
            <span>{f.label}</span>
            {f.type === "boolean" ? (
              <Checkbox checked={Boolean(values[f.id])} onChange={(checked) => setValues((v) => ({ ...v, [f.id]: checked }))} />
            ) : f.type === "select" ? (
              <Select
                value={String(values[f.id] ?? "")}
                options={(f.options ?? []).map((opt) => ({ value: opt, label: opt }))}
                onChange={(next) => setValues((v) => ({ ...v, [f.id]: next }))}
              />
            ) : f.type === "number" ? (
              <InputNumber
                placeholder={f.placeholder}
                value={Number(values[f.id] ?? 0)}
                onChange={(val) => setValues((v) => ({ ...v, [f.id]: Number(val ?? 0) }))}
              />
            ) : (
              <Input
                placeholder={f.placeholder}
                value={String(values[f.id] ?? "")}
                onChange={(val) => setValues((v) => ({ ...v, [f.id]: val }))}
              />
            )}
          </label>
        ))}
        <ActionBar right={<ActionButton type="submit" variant="primary" disabled={handlers.busy}>{block.submitLabel ?? t("plugins.submit")}</ActionButton>} />
      </Space>
    </form>
  );
}

function BlockNode({ block, handlers }: { block: StructuredBlock; handlers: ViewInteractionHandlers }) {
  switch (block.kind) {
    case "markdown":
      return (
        <div className="plugin-markdown">
          <Markdown remarkPlugins={[remarkGfm]}>{block.content}</Markdown>
        </div>
      );
    case "metric":
      return (
        <Card size="small" style={{ minWidth: 130 }}>
          <Statistic title={block.label} value={block.value} suffix={block.unit} />
        </Card>
      );
    case "badge":
      return <Tag color={TONE_COLOR[block.tone ?? "info"]}>{block.text}</Tag>;
    case "keyValue":
      return (
        <Descriptions
          column={1}
          size="small"
          border
          data={block.items.map((item) => ({ label: item.key, value: item.value }))}
        />
      );
    case "table":
      return (
        <Table
          size="small"
          pagination={false}
          scroll={{ x: true }}
          columns={block.columns.map((c, i) => ({ title: c, dataIndex: `c${i}`, key: `c${i}` }))}
          data={block.rows.map((row, r) => Object.fromEntries([["key", String(r)], ...row.map((cell, c) => [`c${c}`, cell])]))}
        />
      );
    case "section":
      return block.collapsible ? (
        <Collapse defaultActiveKey={block.defaultOpen ?? true ? ["sec"] : []}>
          <Collapse.Item header={block.title} name="sec">
            <Space direction="vertical" size={10} style={{ width: "100%" }}>
              {block.blocks.map((b, i) => <BlockNode key={i} block={b} handlers={handlers} />)}
            </Space>
          </Collapse.Item>
        </Collapse>
      ) : (
        <Card title={block.title} size="small">
          <Space direction="vertical" size={10} style={{ width: "100%" }}>
            {block.blocks.map((b, i) => <BlockNode key={i} block={b} handlers={handlers} />)}
          </Space>
        </Card>
      );
    case "actions": {
      const renderAction = (item: Extract<StructuredBlock, { kind: "actions" }>["items"][number]) => (
        <ActionButton
          key={item.id}
          variant={item.primary ? "primary" : "secondary"}
          disabled={handlers.busy}
          onClick={() => {
            if (item.action === "export") handlers.onExport?.();
            else if (item.action === "navigate" && item.target) handlers.onNavigate?.(item.target);
            else handlers.onCallback(item.id);
          }}
        >
          {item.label}
        </ActionButton>
      );
      const leftItems = block.items.filter((i) => !i.primary);
      const rightItems = block.items.filter((i) => i.primary);
      return (
        <ActionBar
          left={leftItems.length ? <>{leftItems.map(renderAction)}</> : undefined}
          right={rightItems.length ? <>{rightItems.map(renderAction)}</> : undefined}
        />
      );
    }
    case "form":
      return <FormBlock block={block} handlers={handlers} />;
  }
}

function BlockList({ blocks, handlers }: { blocks: StructuredBlock[]; handlers: ViewInteractionHandlers }) {
  const nodes: React.ReactNode[] = [];
  for (let i = 0; i < blocks.length; i++) {
    if (blocks[i].kind === "metric") {
      const group: StructuredBlock[] = [];
      while (i < blocks.length && blocks[i].kind === "metric") group.push(blocks[i++]);
      i--;
      nodes.push(
        <Space wrap size={12} key={"metrics-" + i}>
          {group.map((m, idx) => <BlockNode key={idx} block={m} handlers={handlers} />)}
        </Space>,
      );
    } else {
      nodes.push(<BlockNode key={i} block={blocks[i]} handlers={handlers} />);
    }
  }
  return <div className="stack-12">{nodes}</div>;
}

export function StructuredViewRenderer({ view, handlers }: { view: StructuredView; handlers: ViewInteractionHandlers }) {
  return (
    <div className="plugin-structured">
      {view.title && <Typography.Title heading={5} style={{ marginTop: 0 }}>{view.title}</Typography.Title>}
      <BlockList blocks={view.blocks} handlers={handlers} />
    </div>
  );
}
