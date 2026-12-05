import type { SupportRefreshResult } from "../model";
import { fetchOptional, marketURL } from "../plugins/download";
import type { SupportStore } from "./store";

/**
 * Fetches optional market announcements without throwing on 404 or transient sync errors.
 */
export async function refreshNotices(store: SupportStore, baseUrl?: string): Promise<SupportRefreshResult> {
  try {
    const bytes = await fetchOptional(marketURL("announcements.json", baseUrl), 1024 * 1024);
    if (!bytes) return { ok: true, latest: null };
    return { ok: true, latest: store.receive(JSON.parse(bytes.toString("utf8"))) };
  } catch {
    return { ok: false };
  }
}
