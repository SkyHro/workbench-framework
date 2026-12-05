import { existsSync } from "node:fs";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { parsePackage, type Manifest } from "@skyhro/workbench-plugin-contract";
import { validateExtensionHeader } from "@skyhro/workbench-plugin-sdk";
import { bundleEntry } from "@skyhro/workbench-plugin-sdk/node";
import { tMain } from "../i18n";

export interface DevMountEntry {
  id: string;
  dir: string;
  entry: string;
  manifest: Manifest;
}

const DEFAULT_ENTRIES = ["src/activate.ts", "src/activate.js", "activate.ts", "activate.js", "dist/activate.js"];

function resolveEntryPath(dir: string, explicit?: unknown): string {
  if (typeof explicit === "string" && explicit.trim()) {
    const resolved = path.resolve(dir, explicit);
    if (!existsSync(resolved)) throw new Error(tMain("main.devMount.missingEntry", { entry: explicit }));
    return resolved;
  }
  for (const rel of DEFAULT_ENTRIES) {
    const candidate = path.join(dir, rel);
    if (existsSync(candidate)) return candidate;
  }
  throw new Error(tMain("main.devMount.noEntry"));
}

function loadManifestFromDir(dir: string, rawText: string): { manifest: Manifest; entry: string } {
  const data = JSON.parse(rawText);
  if (data?.kind === "extension") {
    const header = validateExtensionHeader(data);
    const entry = resolveEntryPath(dir, data.entry);
    const source = bundleEntry(entry, header.runtime ?? "sandbox");
    return { manifest: parsePackage({ ...data, source }), entry };
  }
  return { manifest: parsePackage(data), entry: "" };
}

export class DevMounts {
  constructor(private db: DatabaseSync) {
    db.exec("CREATE TABLE IF NOT EXISTS plugin_dev_mounts (id TEXT PRIMARY KEY, dir TEXT NOT NULL, entry TEXT NOT NULL, manifest TEXT NOT NULL)");
  }

  async mount(dir: string): Promise<DevMountEntry> {
    const absDir = path.resolve(dir);
    const rawText = await fs.readFile(path.join(absDir, "manifest.json"), "utf8");
    const { manifest, entry } = loadManifestFromDir(absDir, rawText);
    this.db.prepare("INSERT OR REPLACE INTO plugin_dev_mounts VALUES(?,?,?,?)").run(
      manifest.id, absDir, entry, JSON.stringify(manifest),
    );
    return { id: manifest.id, dir: absDir, entry, manifest };
  }

  async reload(id: string): Promise<DevMountEntry> {
    const row = this.db.prepare("SELECT dir FROM plugin_dev_mounts WHERE id=?").get(id);
    if (!row) throw new Error(tMain("main.devMount.notFound", { id }));
    return this.mount(String(row.dir));
  }

  unmount(id: string) {
    this.db.prepare("DELETE FROM plugin_dev_mounts WHERE id=?").run(id);
  }

  list(): DevMountEntry[] {
    return this.db.prepare("SELECT * FROM plugin_dev_mounts ORDER BY id").all().map((r) => ({
      id: String(r.id),
      dir: String(r.dir),
      entry: String(r.entry),
      manifest: JSON.parse(String(r.manifest)) as Manifest,
    }));
  }
}
