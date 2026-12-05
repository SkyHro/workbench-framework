import type { Context, Slot, StructuredView } from "@skyhro/workbench-plugin-sdk";

export function activate(context: Context<Slot>): StructuredView {
  if (context.item) {
    const tags = context.item.tags ?? [];
    return {
      kind: "structured",
      title: `${context.item.name} · 扩展检查`,
      blocks: [
        { kind: "metric", label: "标签数", value: tags.length, tone: tags.length ? "ok" : "info" },
        {
          kind: "keyValue",
          items: [
            { key: "分类", value: context.item.category || "未分类" },
            { key: "标签", value: tags.join("、") || "无" },
          ],
        },
        { kind: "markdown", content: context.item.description || "暂无描述信息。" },
      ],
    };
  }

  const items = context.workspace?.items ?? [];
  const categories = new Set(items.map((item) => item.category || "默认")).size;
  return {
    kind: "structured",
    title: "工作区概览面板",
    blocks: [
      { kind: "metric", label: "条目总数", value: items.length, tone: "info" },
      { kind: "metric", label: "分类数量", value: categories, tone: "ok" },
      {
        kind: "table",
        columns: ["名称", "分类", "标签数"],
        rows: items.map((item) => [item.name, item.category || "默认", item.tags.length]),
      },
    ],
  };
}
