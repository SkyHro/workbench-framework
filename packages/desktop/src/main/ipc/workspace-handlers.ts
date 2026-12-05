import { shell } from "electron";
import type { CreateWorkspaceItemInput } from "../../shared/model";
import { normalizeExternalUrl } from "../../shared/support";
import { tMain } from "../i18n";
import type { Store } from "../store";

export function registerWorkspaceHandlers(
  handle: (name: string, fn: (...args: any[]) => unknown) => void,
  db: Store,
  notifyChanged: () => void,
) {
  handle("items", () => db.listItems());

  handle("createItem", (input: CreateWorkspaceItemInput) => {
    const created = db.createItem(input);
    notifyChanged();
    return created;
  });

  handle("deleteItem", (id: unknown) => {
    if (typeof id !== "string" || !id.trim()) throw new Error(tMain("main.ipc.itemNotFound"));
    db.deleteItem(id.trim());
    notifyChanged();
  });

  handle("refreshWorkspace", () => {
    notifyChanged();
    return db.listItems();
  });

  handle("openExternalUrl", (url: unknown) => {
    const safeUrl = normalizeExternalUrl(url, (key, params) => tMain(key, params));
    return shell.openExternal(safeUrl);
  });
}
