import { createWorkbenchMain, tMain } from "@workbench/core/main";
import * as path from "node:path";
import releaseMarket from "./market-source.json";
import { migrateDatabase } from "./migrations";
import { registerWorkspaceHandlers } from "./workspace-handlers";
import { WorkspaceStore } from "./workspace-store";

createWorkbenchMain({
  pagePath: path.join(__dirname, "../ui/index.html"),
  iconPath: path.join(__dirname, "../ui/workbench.png"),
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
});
