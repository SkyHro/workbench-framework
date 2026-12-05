import { DatabaseSync } from "node:sqlite";
import type { MarketSourceDefaults } from "./plugins/sources";
import { PluginRegistry } from "./plugins";
import { SupportStore } from "./support/store";

export interface CoreStoreOptions {
  market?: MarketSourceDefaults;
  migrations?: (db: DatabaseSync) => void;
}

/** Core SQLite store managing support notices/reports and plugin registry state. */
export class CoreStore {
  readonly support: SupportStore;
  readonly plugins: PluginRegistry;
  private db: DatabaseSync;

  constructor(filename: string, clientVersion?: string, options: CoreStoreOptions = {}) {
    this.db = new DatabaseSync(filename);
    options.migrations?.(this.db);
    this.support = new SupportStore(this.db, clientVersion ?? "dev");
    this.plugins = new PluginRegistry(this.db, clientVersion, options.market);
  }

  getDb(): DatabaseSync {
    return this.db;
  }

  close(): void {
    this.db.close();
  }
}
