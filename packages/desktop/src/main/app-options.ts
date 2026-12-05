import { tMain, type WorkbenchBaseOptions } from "@skyhro/workbench-core/web";
import releaseMarket from "./market-source.json";
import { migrateDatabase } from "./migrations";
import { registerWorkspaceHandlers } from "./workspace-handlers";
import { WorkspaceStore } from "./workspace-store";

export function createDesktopOptions(): WorkbenchBaseOptions {
  return {
    issueRepo: "SkyHro/workbench-framework",
    defaultMarketUrl: releaseMarket.url || undefined,
    migrations: migrateDatabase,
    resolveItem: (db, id) => {
      const item = new WorkspaceStore(db).findItem(id);
      if (item) return item;
      throw new Error(tMain("main.ipc.itemNotFound"));
    },
    listItems: (db) => new WorkspaceStore(db).listItems(),
    registerHandlers: (ctx) => {
      registerWorkspaceHandlers(ctx, new WorkspaceStore(ctx.db));
    },
    onRefresh: async (ctx) => {
      ctx.notifyApp("workspaceChanged");
    },
  };
}
