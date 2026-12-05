import { tMain } from "../i18n";
import type { SupportRefreshResult } from "../model";
import { createIssue, issueBaseFor, issueDraft } from "./issues";
import type { SupportStore } from "./store";
import { refreshNotices } from "./sync";
import { issueRepo as defaultIssueRepo } from "./types";

export interface SupportHandlerOptions {
  issueRepo?: string;
  marketUrl?: string;
  openExternal?: (url: string) => Promise<void>;
}

export function supportHandlers(
  handle: (name: string, fn: (...args: any[]) => unknown) => void,
  store: SupportStore,
  options: SupportHandlerOptions = {},
) {
  let refresh: Promise<SupportRefreshResult> | undefined;
  const pending = new Set<string>();
  const repo = options.issueRepo?.trim() || defaultIssueRepo;
  const base = issueBaseFor(repo);

  handle("supportState", () => store.snapshot());
  handle("supportRefresh", () => {
    refresh ??= refreshNotices(store, options.marketUrl).finally(() => { refresh = undefined; });
    return refresh;
  });
  handle("supportRead", (ids) => {
    if (!Array.isArray(ids) || ids.length > 100 || ids.some((id) => typeof id !== "string")) {
      throw Error(tMain("main.support.invalidNoticeIds"));
    }
    store.markRead(ids);
  });
  handle("supportSeen", (ids) => {
    if (!Array.isArray(ids) || ids.length > 200 || ids.some((id) => typeof id !== "string")) {
      throw Error(tMain("main.support.invalidReportIds"));
    }
    store.markSeen(ids);
  });
  handle("supportNote", (id, note) => { store.setNote(id, note); store.changed?.(); });
  handle("supportNew", () => store.capture("使用问题", tMain("main.support.userFeedbackStack")));
  handle("supportCapture", (type, stack, eventKey) => {
    if (type !== "error" && type !== "unhandledrejection" && type !== "renderer") {
      throw Error(tMain("main.support.invalidErrorSource"));
    }
    const kind = type === "renderer" ? tMain("main.support.rendererErrKind") : tMain("main.support.pageErrKind");
    const key = typeof eventKey === "string" && eventKey ? eventKey.slice(0, 128) : undefined;
    store.capture(kind, type, typeof stack === "string" ? stack.slice(0, 16000) : "", key);
  });
  handle("supportIssue", async (id, mode, note = "") => {
    if (pending.has(id)) throw Error(tMain("main.support.issuePending"));
    store.setNote(id, note);
    const report = store.report(id);
    if (report.issue) {
      const targetUrl = base + "/" + report.issue;
      if (options.openExternal) { await options.openExternal(targetUrl); return; }
      return { openUrl: targetUrl };
    }
    if (report.kind === "使用问题" && !report.note) throw Error(tMain("main.support.reproRequired"));
    pending.add(id);
    try {
      if (mode === "browser") {
        const draftUrl = issueDraft(report, repo);
        if (options.openExternal) await options.openExternal(draftUrl);
        store.receipt(id, null);
        return options.openExternal ? undefined : { openUrl: draftUrl };
      } else if (mode === "create") {
        let number;
        try { number = await createIssue(report, undefined, repo); }
        catch { throw Error(tMain("main.support.githubFailed")); }
        store.receipt(id, number);
      } else throw Error(tMain("main.support.unknownMode"));
    } finally { pending.delete(id); }
  });
}
