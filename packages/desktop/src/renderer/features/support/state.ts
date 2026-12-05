import { create } from "zustand";
import type { SupportSnapshot } from "../../../shared/support";
import { t } from "../../app/i18n";
import { reportError, reportWarning } from "./error-reporter";

type SupportState = SupportSnapshot & { toast: { text: string } | null; syncing: boolean; error: string };
export const useSupport = create<SupportState>(() => ({ notices: [], reports: [], toast: null, syncing: false, error: "" }));
export function notify(text: string) {
  useSupport.setState({ toast: { text } });
}
let read = 0;
export async function loadSupport() {
  const number = ++read;
  try {
    const state = await window.desk.supportState();
    if (number === read) useSupport.setState({ ...state, error: "" });
  } catch (e) {
    const msg = t("support.error.loadState");
    useSupport.setState({ error: msg });
    reportError("support.load", e, { fallback: msg, record: true });
  }
}
export async function syncNotices() {
  if (useSupport.getState().syncing) return;
  useSupport.setState({ syncing: true, error: "" });
  try {
    const result = await window.desk.supportRefresh();
    if (result.ok) {
      await loadSupport();
      if (result.latest) notify(t("support.notice.latest", { latest: result.latest }));
      return;
    }
  } catch {
    // Fall through to the cached-notices warning below when IPC fails unexpectedly.
  } finally {
    useSupport.setState({ syncing: false });
  }
  const msg = t("support.error.syncNotices");
  useSupport.setState({ error: msg });
  reportWarning(msg, { id: "support:sync" });
}
