export interface Announcement {
  id: string;
  title: string;
  body: string;
  published: string;
}

export interface ErrorReport {
  id: string;
  kind: string;
  operation: string;
  occurred: string;
  frames: string[];
  version: string;
  platform: string;
  issue: number | null;
  draft: boolean;
  seen: boolean;
  note?: string;
}

export interface SupportSnapshot {
  notices: (Announcement & { unread: boolean })[];
  reports: ErrorReport[];
}

export const issueRepo = "SkyHro/workbench-framework";

export type SupportTextKey =
  | "main.support.urlInvalid"
  | "main.support.urlFormatInvalid"
  | "main.support.urlHttpOnly"
  | "main.support.oldMainProcess"
  | "main.support.issue.title"
  | "main.support.issue.kind"
  | "main.support.issue.op"
  | "main.support.issue.occurred"
  | "main.support.issue.version"
  | "main.support.issue.platform"
  | "main.support.issue.frames"
  | "main.support.issue.notProvided"
  | "main.support.issue.id"
  | "main.support.issue.note";

const DEFAULT_SUPPORT_TEXT: Record<SupportTextKey, string> = {
  "main.support.urlInvalid": "外链地址无效",
  "main.support.urlFormatInvalid": "外链地址格式无效",
  "main.support.urlHttpOnly": "仅支持打开 http 或 https 外链",
  "main.support.oldMainProcess": "当前运行的工作台主进程版本较旧（缺少服务接口），请完全退出并重启应用后重试",
  "main.support.issue.title": "[工作台反馈] {kind} · {op}",
  "main.support.issue.kind": "问题：{kind}",
  "main.support.issue.op": "操作：{op}",
  "main.support.issue.occurred": "发生时间：{time}",
  "main.support.issue.version": "工作台版本：{version}",
  "main.support.issue.platform": "平台：{platform}",
  "main.support.issue.frames": "堆栈位置：{frames}",
  "main.support.issue.notProvided": "未提供",
  "main.support.issue.id": "反馈编号：{id}",
  "main.support.issue.note": "复现步骤：{note}",
};

export type SupportTranslator = (key: SupportTextKey, params?: Record<string, string | number>) => string;

function defaultSupportTranslate(key: SupportTextKey, params?: Record<string, string | number>): string {
  const tpl = DEFAULT_SUPPORT_TEXT[key];
  return params ? tpl.replace(/\{(\w+)\}/g, (_m, k) => (k in params ? String(params[k]) : `{${k}}`)) : tpl;
}

export function normalizeExternalUrl(url: unknown, tr: SupportTranslator = defaultSupportTranslate): string {
  if (typeof url !== "string" || !url.trim()) throw new Error(tr("main.support.urlInvalid"));
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    throw new Error(tr("main.support.urlFormatInvalid"));
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(tr("main.support.urlHttpOnly"));
  }
  return parsed.toString();
}

export function formatIpcError(
  error: unknown,
  fallback = "操作未完成，请稍后重试",
  oldProcessMessage = DEFAULT_SUPPORT_TEXT["main.support.oldMainProcess"],
): string {
  const raw = typeof error === "string"
    ? error.trim()
    : error instanceof Error
      ? error.message.trim()
      : "";
  if (!raw) return fallback;
  const unwrapped = raw
    .replace(/^Error invoking remote method '[^']+':\s*/i, "")
    .replace(/^(?:[A-Za-z]*Error:\s*)+/, "")
    .trim();
  if (/No handler registered for '?desk:[^']+'?/i.test(unwrapped)) {
    return oldProcessMessage;
  }
  return unwrapped || fallback;
}

export function issueText(report: ErrorReport, tr: SupportTranslator = defaultSupportTranslate) {
  return {
    title: tr("main.support.issue.title", { kind: report.kind, op: report.operation }),
    body: [
      tr("main.support.issue.kind", { kind: report.kind }),
      tr("main.support.issue.op", { op: report.operation }),
      tr("main.support.issue.occurred", { time: report.occurred }),
      tr("main.support.issue.version", { version: report.version }),
      tr("main.support.issue.platform", { platform: report.platform }),
      tr("main.support.issue.frames", { frames: report.frames.join(" → ") || tr("main.support.issue.notProvided") }),
      tr("main.support.issue.id", { id: report.id }),
      ...(report.note ? ["", tr("main.support.issue.note", { note: report.note })] : []),
    ].join("\n"),
  };
}
