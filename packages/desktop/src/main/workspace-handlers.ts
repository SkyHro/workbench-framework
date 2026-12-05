import { tMain, type WorkbenchHostContext } from "@skyhro/workbench-core/web";
import type { CreateWorkspaceItemInput } from "../shared/model";
import { WorkspaceStore } from "./workspace-store";

export function registerWorkspaceHandlers(ctx: WorkbenchHostContext, store: WorkspaceStore): void {
  const notify = () => ctx.notifyApp("workspaceChanged");

  ctx.handleApp("items", () => store.listItems());

  ctx.handleApp("createItem", (input: CreateWorkspaceItemInput) => {
    const created = store.createItem(input);
    notify();
    return created;
  });

  ctx.handleApp("deleteItem", (id: unknown) => {
    if (typeof id !== "string" || !id.trim()) throw new Error(tMain("main.ipc.itemNotFound"));
    store.deleteItem(id.trim());
    notify();
  });

  ctx.handleApp("refreshWorkspace", () => {
    notify();
    return store.listItems();
  });
}
