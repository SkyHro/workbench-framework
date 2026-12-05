import type { WorkbenchBaseOptions } from "@skyhro/workbench-core/web";

export interface NoteItem {
  id: number;
  title: string;
  createdAt: string;
}

export const baseOptions: WorkbenchBaseOptions = {
  title: "Workbench Example",
  migrations: (db) => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        createdAt TEXT NOT NULL
      )
    `);
    const row = db.prepare("SELECT COUNT(*) AS total FROM notes").get() as { total: number };
    if (row.total === 0) {
      db.prepare("INSERT INTO notes (title, createdAt) VALUES (?, ?)").run(
        "欢迎使用 Workbench Framework",
        new Date().toISOString(),
      );
    }
  },
  registerHandlers: (ctx) => {
    const listNotes = () => ctx.db.prepare("SELECT id, title, createdAt FROM notes ORDER BY id DESC").all();

    ctx.handleApp("notes:list", listNotes);
    ctx.handleApp("notes:add", (title: string) => {
      const clean = String(title ?? "").trim();
      if (!clean) throw new Error("标题不能为空");
      ctx.db.prepare("INSERT INTO notes (title, createdAt) VALUES (?, ?)").run(clean, new Date().toISOString());
      ctx.notifyApp("notes:changed");
      return listNotes();
    });
    ctx.handleApp("notes:remove", (id: number) => {
      ctx.db.prepare("DELETE FROM notes WHERE id = ?").run(Number(id));
      ctx.notifyApp("notes:changed");
      return listNotes();
    });
  },
};
