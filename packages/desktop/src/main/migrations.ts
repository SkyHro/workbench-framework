import type { DatabaseSync } from "node:sqlite";

const schemaSQL = `
  CREATE TABLE IF NOT EXISTS workspace_items (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT '示例',
    tags TEXT NOT NULL DEFAULT '[]',
    updated_at TEXT NOT NULL
  );
`;

const SEED_ITEMS = [
  {
    id: "sample-shell",
    name: "三栏桌面外壳",
    description: "包含主图标栏、可折叠二级侧栏、前进/后退历史栈与命令面板（⌘K）。",
    category: "核心架构",
    tags: ["electron", "arco-design", "navigation"],
  },
  {
    id: "sample-plugins",
    name: "沙箱与宿主插件引擎",
    description: "支持 QuickJS 沙箱扩展、受限 Node 宿主子进程、权限授权与声明式 StructuredView。",
    category: "插件平台",
    tags: ["quickjs", "plugin-sdk", "permissions"],
  },
  {
    id: "sample-appearance",
    name: "主题与多语言生态",
    description: "内置深浅色模式切换，并通过 appearance.theme / appearance.style / i18n.locale 插件扩展外观与语种。",
    category: "界面定制",
    tags: ["theme", "i18n", "tokens"],
  },
];

export function migrateDatabase(db: DatabaseSync) {
  db.exec(schemaSQL);
  const row = db.prepare("PRAGMA user_version").get() as { user_version: number } | undefined;
  const version = row?.user_version ?? 0;
  if (version < 1) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const insert = db.prepare(
        "INSERT OR IGNORE INTO workspace_items (id, name, description, category, tags, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
      );
      const now = new Date().toISOString();
      for (const item of SEED_ITEMS) {
        insert.run(item.id, item.name, item.description, item.category, JSON.stringify(item.tags), now);
      }
      db.exec("PRAGMA user_version = 1");
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
}
