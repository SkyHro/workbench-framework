import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import type { CreateWorkspaceItemInput, WorkspaceItem } from "../shared/model";
import { migrateDatabase } from "./migrations";
import { PluginRegistry } from "./plugins";
import { SupportStore } from "./support/store";

function parseTags(raw: unknown): string[] {
  try {
    const parsed = JSON.parse(String(raw));
    return Array.isArray(parsed) ? parsed.filter((tag): tag is string => typeof tag === "string") : [];
  } catch {
    return [];
  }
}

export class Store {
  readonly support: SupportStore;
  readonly plugins: PluginRegistry;
  private db: DatabaseSync;

  constructor(filename: string, clientVersion?: string) {
    this.db = new DatabaseSync(filename);
    migrateDatabase(this.db);
    this.support = new SupportStore(this.db, clientVersion ?? "dev");
    this.plugins = new PluginRegistry(this.db, clientVersion);
  }

  listItems(): WorkspaceItem[] {
    return this.db
      .prepare("SELECT id, name, description, category, tags, updated_at FROM workspace_items ORDER BY updated_at DESC, rowid ASC")
      .all()
      .map((row) => ({
        id: String(row.id),
        name: String(row.name),
        description: String(row.description),
        category: String(row.category),
        tags: parseTags(row.tags),
        updatedAt: String(row.updated_at),
      }));
  }

  findItem(id: unknown): WorkspaceItem | undefined {
    if (typeof id !== "string" || !id.trim()) return undefined;
    const row = this.db
      .prepare("SELECT id, name, description, category, tags, updated_at FROM workspace_items WHERE id = ?")
      .get(id.trim());
    if (!row) return undefined;
    return {
      id: String(row.id),
      name: String(row.name),
      description: String(row.description),
      category: String(row.category),
      tags: parseTags(row.tags),
      updatedAt: String(row.updated_at),
    };
  }

  createItem(input: CreateWorkspaceItemInput): WorkspaceItem {
    const name = typeof input.name === "string" ? input.name.trim() : "";
    if (!name || name.length > 80) throw new Error("条目名称须为 1 至 80 个字符");
    const description = typeof input.description === "string" ? input.description.trim().slice(0, 500) : "";
    const category = typeof input.category === "string" && input.category.trim() ? input.category.trim().slice(0, 40) : "示例";
    const tags = Array.isArray(input.tags)
      ? input.tags.map((tag) => String(tag).trim()).filter(Boolean).slice(0, 10)
      : [];
    const item: WorkspaceItem = {
      id: "item-" + randomUUID().slice(0, 8),
      name,
      description,
      category,
      tags,
      updatedAt: new Date().toISOString(),
    };
    this.db
      .prepare("INSERT INTO workspace_items (id, name, description, category, tags, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(item.id, item.name, item.description, item.category, JSON.stringify(item.tags), item.updatedAt);
    return item;
  }

  deleteItem(id: string): void {
    this.db.prepare("DELETE FROM workspace_items WHERE id = ?").run(id);
  }
}
