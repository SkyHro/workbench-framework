import { MAX_PACKAGE_BYTES } from "@skyhro/workbench-plugin-sdk";
import type { CoreWorkbench } from "../../main/model";
import { t } from "./i18n";

async function postRpc<T>(endpoint: string, args: unknown[]): Promise<T> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ args }),
  });
  const payload = (await res.json()) as { ok: boolean; result?: T; error?: string };
  if (!res.ok || !payload.ok) {
    throw new Error(payload.error || `HTTP ${res.status}`);
  }
  return payload.result as T;
}

function callCore<T>(name: string, ...args: unknown[]): Promise<T> {
  return postRpc<T>("/api/core/" + encodeURIComponent(name), args);
}

function pickJsonFile(maxBytes: number, tooLargeMsg: string): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.onchange = async () => {
      try {
        const file = input.files?.[0];
        if (!file) { resolve(null); return; }
        if (file.size > maxBytes) throw new Error(tooLargeMsg);
        resolve(await file.text());
      } catch (err) {
        reject(err);
      }
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}

function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

type EventListener = (payload: unknown) => void;
const listeners = new Map<string, Set<EventListener>>();
let eventSource: EventSource | null = null;

function subscribeEvent(eventName: string, listener: EventListener): () => void {
  if (!eventSource && typeof EventSource !== "undefined") {
    eventSource = new EventSource("/api/events");
    eventSource.onmessage = (msg) => {
      try {
        const parsed = JSON.parse(msg.data) as { event?: string; payload?: unknown };
        if (!parsed.event) return;
        for (const fn of listeners.get(parsed.event) ?? []) fn(parsed.payload);
      } catch {}
    };
  }
  let group = listeners.get(eventName);
  if (!group) {
    group = new Set();
    listeners.set(eventName, group);
  }
  group.add(listener);
  return () => { group?.delete(listener); };
}

/** Browser implementation of CoreWorkbench backed by @skyhro/workbench-core HTTP + SSE endpoints. */
export function createWebBridge(): CoreWorkbench {
  return {
    platformMode: "web",
    supportState: () => callCore("supportState"),
    supportRefresh: () => callCore("supportRefresh"),
    supportRead: (ids) => callCore("supportRead", ids),
    supportCapture: (type, stack, eventKey) => callCore("supportCapture", type, stack, eventKey),
    supportNote: (id, note) => callCore("supportNote", id, note),
    supportNew: () => callCore("supportNew"),
    supportSeen: (ids) => callCore("supportSeen", ids),
    supportIssue: async (id, mode, note) => {
      const res = await callCore<{ openUrl?: string } | void>("supportIssue", id, mode, note);
      if (res && typeof res === "object" && res.openUrl) {
        window.open(res.openUrl, "_blank", "noopener,noreferrer");
      }
      return res;
    },
    onSupportChanged: (listener) => subscribeEvent("desk:supportChanged", () => listener()),
    refreshMarket: () => callCore("refreshMarket"),
    plugins: () => callCore("plugins"),
    marketSources: () => callCore("marketSources"),
    addMarketSource: (input) => callCore("addMarketSource", input),
    toggleMarketSource: (id, enabled) => callCore("toggleMarketSource", id, enabled),
    removeMarketSource: (id) => callCore("removeMarketSource", id),
    previewPlugin: (id) => callCore("previewPlugin", id),
    changePlugin: (id, action, variant) => callCore("changePlugin", id, action, variant),
    importPluginURL: (url) => callCore("importPluginURL", url),
    importPlugin: async () => {
      const raw = await pickJsonFile(MAX_PACKAGE_BYTES, t("main.plugins.sizeLimit"));
      return raw === null ? null : callCore<string | null>("importPlugin", JSON.parse(raw));
    },
    mountDevPlugin: (dir) => {
      const target = dir ?? window.prompt(t("plugins.filters.mountDev"));
      if (!target || !target.trim()) return Promise.resolve(null);
      return callCore("mountDevPlugin", target.trim());
    },
    reloadDevPlugin: (id) => callCore("reloadDevPlugin", id),
    unmountDevPlugin: (id) => callCore("unmountDevPlugin", id),
    grantPluginPermissions: (id, kinds) => callCore("grantPluginPermissions", id, kinds),
    revokePluginPermission: (id, kind) => callCore("revokePluginPermission", id, kind),
    savePluginSettings: (id, values) => callCore("savePluginSettings", id, values),
    runExtension: (...args) => callCore("runExtension", ...args),
    extensionPanel: (...args) => callCore("extensionPanel", ...args),
    extensionExport: async (slot, pluginId, contributionId, itemId) => {
      const file = await callCore<{ filename: string; content: string }>("extensionExport", slot, pluginId, contributionId, itemId, { returnText: true });
      downloadFile(file.filename, file.content, "text/markdown;charset=utf-8");
      return true;
    },
    openExternalUrl: async (url) => {
      const res = await callCore<{ openUrl?: string }>("openExternalUrl", url);
      if (res?.openUrl) window.open(res.openUrl, "_blank", "noopener,noreferrer");
    },
    exportWorkbenchSettings: async (content) => {
      downloadFile("workbench-settings.json", content, "application/json;charset=utf-8");
      return true;
    },
    importWorkbenchSettings: () => pickJsonFile(1024 * 1024, t("main.settings.sizeLimit")),
    invoke: (channel, ...args) => postRpc("/api/app/" + encodeURIComponent(channel), args),
    subscribe: (channel, listener) => subscribeEvent("app:" + channel, (payload) => listener(payload as never)),
  };
}
