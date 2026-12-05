import { parsePackage, metadata } from "@skyhro/workbench-plugin-contract";
import { comparePluginVersions } from "@skyhro/workbench-plugin-contract/version";
import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";

export interface Publisher { namespace: string; publisher: string; tokenSha256: string }

const hash = (bytes: string | Buffer) => createHash("sha256").update(bytes).digest();
class MarketError extends Error {
  readonly status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

class Registry {
  readonly db: DatabaseSync;
  readonly publishers: Publisher[];
  readonly seed: {id: string}[];
  constructor(database: string, publishers: Publisher[], seed: {id: string}[]) {
    this.seed = seed;
    this.publishers = publishers;
    this.db = new DatabaseSync(database);
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS releases (id TEXT, version TEXT, entry TEXT NOT NULL, bytes BLOB NOT NULL, PRIMARY KEY(id,version));" +
      "CREATE TABLE IF NOT EXISTS publishers (namespace TEXT PRIMARY KEY, publisher TEXT NOT NULL, token_sha256 TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL);",
    );
  }
  private allPublishers(): Publisher[] {
    const dynamic = this.db
      .prepare("SELECT namespace, publisher, token_sha256 FROM publishers")
      .all()
      .map((row) => ({
        namespace: String(row.namespace),
        publisher: String(row.publisher),
        tokenSha256: String(row.token_sha256),
      }));
    return [...this.publishers, ...dynamic];
  }
  applyPublisher(input: { namespace?: unknown; publisher?: unknown; inviteCode?: unknown }, requiredInviteCode?: string) {
    const invite = requiredInviteCode ?? process.env.WORKBENCH_APPLY_INVITE_CODE;
    if (invite) {
      const provided = typeof input.inviteCode === "string" ? input.inviteCode : "";
      const expectedBuf = Buffer.from(invite);
      const actualBuf = Buffer.from(provided);
      if (expectedBuf.length !== actualBuf.length || !timingSafeEqual(expectedBuf, actualBuf)) {
        throw new MarketError(403, "邀请码无效");
      }
    }
    const namespace = typeof input.namespace === "string" ? input.namespace.trim() : "";
    const publisher = typeof input.publisher === "string" ? input.publisher.trim() : "";
    if (!/^[a-z][a-z0-9-]{1,31}$/.test(namespace) || namespace === "workbench") {
      throw new MarketError(400, "命名空间需为 2-32 位小写字母、数字或连字符，且不能使用 workbench");
    }
    if (!publisher || publisher.length > 60) {
      throw new MarketError(400, "发布者显示名称须为 1 至 60 个字符");
    }
    if (this.allPublishers().some((author) => author.namespace === namespace)) {
      throw new MarketError(409, `命名空间 ${namespace} 已被占用`);
    }
    const token = randomBytes(32).toString("hex");
    const tokenSha256 = hash(token).toString("hex");
    this.db
      .prepare("INSERT INTO publishers (namespace, publisher, token_sha256, created_at) VALUES (?, ?, ?, ?)")
      .run(namespace, publisher, tokenSha256, new Date().toISOString());
    return { namespace, publisher, token };
  }
  authenticate(header?: string) {
    const match = /^Bearer ([^\s]+)$/.exec(header || "");
    if (match) {
      const digest = hash(match[1]);
      for (const author of this.allPublishers()) {
        if (timingSafeEqual(digest, Buffer.from(author.tokenSha256, "hex"))) return author;
      }
    }
    throw new MarketError(401, "发布凭据无效");
  }
  publish(author: Publisher, bytes: Buffer) {
    let plugin;
    try { plugin = parsePackage(JSON.parse(bytes.toString("utf8"))); }
    catch (error) { throw new MarketError(400, error instanceof Error ? error.message : String(error)); }
    if (!plugin.engines) throw new MarketError(400, "上架需要声明 engines.workbench 客户端版本范围");
    if (!plugin.id.startsWith(author.namespace + ".") || plugin.publisher !== author.publisher)
      throw new MarketError(403, "插件 ID 或发布者与凭据不符");
    if (this.seed.some(p => p.id === plugin.id))
      throw new MarketError(409, "目录已保留此 ID");
    const entry = { ...metadata(plugin), sha256: hash(bytes).toString("hex") };
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const prior = this.db.prepare("SELECT entry FROM releases WHERE id=? ORDER BY rowid DESC LIMIT 1").get(plugin.id);
      if (prior) {
        const old = JSON.parse(String(prior.entry));
        if (old.sha256 === entry.sha256) { this.db.exec("COMMIT"); return entry; }
        if (comparePluginVersions(plugin.version, old.version) <= 0 || old.kind !== plugin.kind || old.publisher !== plugin.publisher)
          throw new MarketError(409, "更新需保留发布者和类型，并提高版本号");
      }
      this.db.prepare("INSERT INTO releases VALUES(?,?,?,?)").run(plugin.id, plugin.version, JSON.stringify(entry), bytes);
      this.db.exec("COMMIT");
      return entry;
    } catch (error) { this.db.exec("ROLLBACK"); throw error; }
  }
  list() {
    const rows = this.db.prepare("SELECT entry FROM releases WHERE rowid IN (SELECT MAX(rowid) FROM releases GROUP BY id) ORDER BY id").all();
    const previous = this.db.prepare("SELECT entry FROM releases WHERE rowid NOT IN (SELECT MAX(rowid) FROM releases GROUP BY id) ORDER BY id,rowid DESC").all();
    return { schemaVersion: 1, plugins: [...this.seed, ...rows.map(row => JSON.parse(String(row.entry)))],
      previousReleases: previous.map(row => JSON.parse(String(row.entry))) };
  }
  bytes(id: string, version: string) {
    const bytes = this.db.prepare("SELECT bytes FROM releases WHERE id=? AND version=?").get(id, version)?.bytes;
    return bytes instanceof Uint8Array ? bytes : undefined;
  }
}

function readPublishers(filename?: string): Publisher[] {
  if (!filename) return [];
  const authors = JSON.parse(readFileSync(filename, "utf8"));
  const namespaces = new Set(), tokens = new Set();
  for (const a of authors) {
    if (!/^[a-z][a-z0-9-]*$/.test(a.namespace) || a.namespace === "workbench" ||
        typeof a.publisher !== "string" || !a.publisher.trim() || !/^[a-f0-9]{64}$/.test(a.tokenSha256) ||
        namespaces.has(a.namespace) || tokens.has(a.tokenSha256)) throw new Error("发布者配置无效");
    namespaces.add(a.namespace); tokens.add(a.tokenSha256);
  }
  return authors;
}
export { Registry, MarketError, readPublishers };
