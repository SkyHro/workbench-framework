import { create } from "zustand";
import type { Listing, LocalePack, Theme } from "../../../main/plugins";
import { desk } from "../../app/bridge";

type CatalogStatus = "loading" | "ready" | "restart" | "error";

interface Catalog {
  plugins: Listing[];
  preview: Theme | LocalePack | null;
  status: CatalogStatus;
  setPreview: (plugin: Theme | LocalePack | null) => void;
}

export const useCatalog = create<Catalog>(set => ({
  plugins: [], preview: null, status: "loading",
  setPreview: preview => set({ preview }),
}));

export function useAppearanceStyle() {
  return useCatalog(({ plugins }) => {
    const style = plugins.find(p => p.enabled && p.installed?.kind === "appearance.style")?.installed;
    return style?.kind === "appearance.style" ? style : undefined;
  });
}

export function useSketchStyle() {
  const style = useAppearanceStyle();
  return style?.preset === "sketch" ? style : undefined;
}

// Apply catalog reads and mutations in invocation order, including across page changes.
let pending = Promise.resolve();
export function updateCatalog(read: () => Promise<Listing[]>) {
  const update = pending.then(async () => {
    const plugins = await read();
    useCatalog.setState({ plugins });
  });
  pending = update.catch(() => {});
  return update;
}

export async function loadCatalog() {
  useCatalog.setState({ status: "loading" });
  if (typeof desk.plugins !== "function") {
    useCatalog.setState({ status: "restart" });
    return;
  }
  try {
    await updateCatalog(() => desk.plugins());
    useCatalog.setState({ status: "ready" });
  } catch (cause) {
    const missing = String(cause).includes("No handler registered for 'desk:plugins'");
    useCatalog.setState({ status: missing ? "restart" : "error" });
    if (!missing) console.error("读取插件目录失败", cause);
  }
}
