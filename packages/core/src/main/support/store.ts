import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import type { Announcement, ErrorReport, SupportSnapshot } from "./types";
import { tMain } from "../i18n";

function parseFeed(value: unknown): Announcement[] {
  if (!Array.isArray(value) || value.length > 100) throw Error(tMain("main.support.invalidNoticeFormat"));
  const ids = new Set<string>();
  return value.map(row => {
    if (!row || typeof row.id !== "string" || !/^[a-z0-9-]{1,80}$/.test(row.id) || ids.has(row.id) ||
      typeof row.title !== "string" || !row.title.trim() || row.title.length > 120 ||
      typeof row.body !== "string" || !row.body.trim() || row.body.length > 4000 ||
      typeof row.published !== "string" || !Number.isFinite(Date.parse(row.published))) throw Error(tMain("main.support.invalidNoticeFormat"));
    ids.add(row.id);
    return {id: row.id, title: row.title, body: row.body, published: new Date(row.published).toISOString()};
  });
}

export class SupportStore {
  changed?: () => void;
  private db: DatabaseSync;
  private version: string;
  constructor(db: DatabaseSync, version: string) {
    this.db = db;
    this.version = version;
    db.exec("CREATE TABLE IF NOT EXISTS notices(id TEXT PRIMARY KEY,data TEXT NOT NULL,unread INTEGER NOT NULL);" +
      "CREATE TABLE IF NOT EXISTS error_reports(id TEXT PRIMARY KEY, event TEXT UNIQUE, data TEXT NOT NULL, issue INTEGER, draft INTEGER DEFAULT 0, seen INTEGER DEFAULT 0)");
  }
  snapshot(): SupportSnapshot {
    return {
      notices: this.db.prepare("SELECT data,unread FROM notices ORDER BY json_extract(data,'$.published') DESC,id").all()
        .map(row => ({...JSON.parse(String(row.data)), unread: !!row.unread})),
      reports: this.db.prepare("SELECT data,issue,draft,seen FROM error_reports ORDER BY rowid DESC").all()
        .map(row => ({...JSON.parse(String(row.data)), issue: row.issue, draft: !!row.draft, seen: !!row.seen})),
    };
  }
  receive(value: unknown) {
    const feed = parseFeed(value);
    const insert = this.db.prepare("INSERT INTO notices VALUES(?,?,1) ON CONFLICT(id) DO UPDATE SET data=excluded.data,unread=1 WHERE data<>excluded.data");
    const changed: Announcement[] = [];
    this.db.exec("BEGIN");
    try {
      for (const item of feed) {
        if (insert.run(item.id, JSON.stringify(item)).changes) changed.push(item);
      }
      this.db.prepare("DELETE FROM notices WHERE id NOT IN (SELECT value FROM json_each(?))").run(JSON.stringify(feed.map(item => item.id)));
      this.db.exec("COMMIT");
    } catch (e) { this.db.exec("ROLLBACK"); throw e; }
    this.changed?.();
    return changed.sort((a, b) => b.published.localeCompare(a.published))[0]?.title ?? null;
  }
  markRead(ids: string[]) {
    this.db.prepare("UPDATE notices SET unread=0 WHERE id IN (SELECT value FROM json_each(?))").run(JSON.stringify(ids));
    this.changed?.();
  }
  markSeen(ids: string[]) {
    this.db.prepare("UPDATE error_reports SET seen=1 WHERE id IN (SELECT value FROM json_each(?))").run(JSON.stringify(ids));
    this.changed?.();
  }
  setNote(id: string, note: string) {
    if (typeof note !== "string" || note.length > 500) throw Error(tMain("main.support.noteTooLong"));
    this.db.prepare("UPDATE error_reports SET data=json_set(data,'$.note',?) WHERE id=? AND issue IS NULL").run(note.trim(), id);
  }
  capture(kind: string, operation: string, error?: unknown, event?: string) {
    const stack = error instanceof Error ? error.stack : typeof error === "string" ? error : "";
    const frames = (stack || "").slice(0, 16000).split("\n").filter(line => /^\s*at /.test(line))
      .flatMap(line => {
        const location = line.match(/:(\d{1,8}:\d{1,8})\)?$/)?.[1];
        if (!location) return [];
        const module = line.replaceAll("\\", "/").match(/\/dist\/main\/(main|plugins|store|extensions\/runtime|support\/handlers)\.js:/)?.[1];
        return module ? module + ":" + location : location;
      }).slice(0, 6);
    const id = randomUUID();
    const data = {id, kind, operation, occurred: new Date().toISOString(), frames, version: this.version, platform: process.platform};
    const added = this.db.prepare("INSERT OR IGNORE INTO error_reports(id,event,data) VALUES(?,?,?)")
      .run(id, event ?? null, JSON.stringify(data)).changes;
    if (added) {
      this.db.exec("DELETE FROM error_reports WHERE rowid < (SELECT rowid FROM error_reports ORDER BY rowid DESC LIMIT 1 OFFSET 199)");
      this.changed?.();
    }
  }
  report(id: string): ErrorReport {
    const row = this.db.prepare("SELECT data,issue,draft,seen FROM error_reports WHERE id=?").get(id);
    if (!row) throw Error(tMain("main.support.reportNotFound"));
    return {...JSON.parse(String(row.data)), issue: row.issue, draft: !!row.draft, seen: !!row.seen};
  }
  receipt(id: string, issue: number | null) {
    this.db.prepare("UPDATE error_reports SET issue=coalesce(issue,?),draft=? WHERE id=?").run(issue, Number(!issue), id);
    this.changed?.();
  }
}
