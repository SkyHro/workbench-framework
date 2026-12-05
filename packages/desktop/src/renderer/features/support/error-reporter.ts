import { Message } from "@arco-design/web-react";
import { formatIpcError } from "../../../shared/support";
import { t } from "../../app/i18n";

const recentMessages = new Map<string, number>();
const DEDUPE_WINDOW_MS = 2500;

function extractMessage(error: unknown, fallback = t("support.err.fallback")): string {
  return formatIpcError(error, fallback, t("main.support.oldMainProcess"));
}

function shouldEmit(key: string): boolean {
  const now = Date.now();
  const prev = recentMessages.get(key) ?? 0;
  if (now - prev < DEDUPE_WINDOW_MS) return false;
  recentMessages.set(key, now);
  if (recentMessages.size > 60) {
    for (const [k, ts] of recentMessages) {
      if (now - ts > 15_000) recentMessages.delete(k);
    }
  }
  return true;
}

export function reportError(
  operation: string,
  error: unknown,
  options?: { fallback?: string; record?: boolean; eventKey?: string },
): string {
  const text = extractMessage(error, options?.fallback);
  if (shouldEmit(`err:${text}`)) {
    Message.error({
      id: `err:${operation}`,
      content: text,
      duration: 4800,
      closable: true,
    });
  }
  if (options?.record) {
    const stack = error instanceof Error && error.stack ? `${text}\n${error.stack}` : `${operation}: ${text}`;
    void window.desk.supportCapture?.("renderer", stack, options.eventKey ?? `${operation}:${text.slice(0, 64)}`).catch(() => {});
  }
  return text;
}

export function reportWarning(text: string, options?: { id?: string; record?: boolean; operation?: string }): void {
  if (!text.trim()) return;
  if (shouldEmit(`warn:${text}`)) {
    Message.warning({
      id: options?.id ?? `warn:${text.slice(0, 32)}`,
      content: text,
      duration: 4200,
      closable: true,
    });
  }
  if (options?.record) {
    void window.desk.supportCapture?.("renderer", `${options.operation ?? "warning"}: ${text}`).catch(() => {});
  }
}
