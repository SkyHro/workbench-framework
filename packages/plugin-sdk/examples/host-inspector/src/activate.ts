import type { Context, HostApi, Slot, StructuredView } from "@skyhro/workbench-plugin-sdk";

export async function activate(context: Context<Slot>, api?: HostApi): Promise<StructuredView> {
  if (context.slot === "item.actions" && context.item) {
    if (api) {
      await api.storage.set("lastItem", context.item.name);
      await api.workbench.notify(`扩展已处理条目：${context.item.name}`);
    }
    return {
      kind: "structured",
      blocks: [{ kind: "badge", text: `已记录 ${context.item.name}`, tone: "ok" }],
    };
  }
  const items = context.workspace?.items ?? [];
  const minTags = Number(context.settings?.minTags ?? 1);
  const flagged = items.filter((item) => item.tags.length < minTags);
  if (api) await api.storage.set("lastCount", String(items.length));
  return {
    kind: "structured",
    title: "工作区条目检查",
    blocks: [
      { kind: "metric", label: "条目总数", value: items.length, tone: "info" },
      { kind: "metric", label: "标签不足项", value: flagged.length, tone: flagged.length ? "warn" : "ok" },
      {
        kind: "table",
        columns: ["名称", "分类", "标签数"],
        rows: items.map((item) => [item.name, item.category || "默认", item.tags.length]),
      },
    ],
  };
}
