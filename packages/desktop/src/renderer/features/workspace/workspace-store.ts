import { desk } from "@skyhro/workbench-core/renderer";
import { formatIpcError } from "@skyhro/workbench-core/shared";
import { create } from "zustand";
import type { CreateWorkspaceItemInput, WorkspaceItem } from "../../../shared/model";

interface WorkspaceState {
  items: WorkspaceItem[];
  busy: boolean;
  error: string;
}

export const useWorkspace = create<WorkspaceState>(() => ({
  items: [],
  busy: false,
  error: "",
}));

export async function refreshWorkspace(
  load: () => Promise<WorkspaceItem[]> = () => desk.invoke<WorkspaceItem[]>("items"),
): Promise<void> {
  useWorkspace.setState({ busy: true, error: "" });
  try {
    const items = await load();
    useWorkspace.setState({ items, busy: false });
  } catch (error) {
    useWorkspace.setState({ busy: false, error: formatIpcError(error) });
  }
}

export async function createWorkspaceItem(input: CreateWorkspaceItemInput): Promise<WorkspaceItem> {
  const created = await desk.invoke<WorkspaceItem>("createItem", input);
  await refreshWorkspace();
  return created;
}

export async function deleteWorkspaceItem(id: string): Promise<void> {
  await desk.invoke("deleteItem", id);
  await refreshWorkspace();
}
