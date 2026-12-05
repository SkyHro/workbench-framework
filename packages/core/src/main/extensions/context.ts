import type { Context, Extension, Slot } from "@skyhro/workbench-plugin-sdk";
import type { CorePluginItem } from "../../shared/model";
import type { PluginRegistry } from "../plugins";

export interface ContextBuildInput {
  item?: CorePluginItem;
  items?: CorePluginItem[];
  plugins?: PluginRegistry;
  listItems?: () => CorePluginItem[] | Promise<CorePluginItem[]>;
  action?: { id: string; formValues?: Record<string, string | number | boolean> };
}

const INSTANCE_SLOTS = new Set<Slot>(["item.detail", "item.actions"]);

export async function buildPluginContext(
  plugin: Extension,
  slot: Slot,
  contributionId: string,
  input: ContextBuildInput,
): Promise<Context<Slot>> {
  const settings = input.plugins?.storage.getSettings(plugin.id, plugin.settings);
  if (INSTANCE_SLOTS.has(slot)) {
    const item = input.item;
    if (!item) throw new Error("实例扩展点缺少目标条目");
    return {
      slot,
      contributionId,
      ...(settings ? { settings } : {}),
      ...(input.action ? { action: input.action } : {}),
      item: {
        id: item.id,
        name: item.name,
        description: item.description,
        category: item.category,
        tags: item.tags,
        ...(item.metadata || item.updatedAt
          ? { metadata: { ...(item.updatedAt ? { updatedAt: item.updatedAt } : {}), ...item.metadata } }
          : {}),
      },
    };
  }

  const allItems = input.items ?? (input.listItems ? await input.listItems() : []);
  return {
    slot,
    contributionId,
    ...(settings ? { settings } : {}),
    ...(input.action ? { action: input.action } : {}),
    item: undefined,
    workspace: {
      items: allItems.map((item) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        category: item.category,
        tags: item.tags,
      })),
    },
  };
}
