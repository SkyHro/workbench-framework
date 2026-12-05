import semver from "semver";
import { check, isRecord, parsePermissions, parseSettingsSchema, textField, VALID_SLOTS } from "./guards.js";
import type { Contribution, ContributionMetadata, Engines, Extension, RuntimeKind, Slot } from "./types.js";

export * from "./types.js";
export { isRecord, check, textField, VALID_SLOTS, VALID_PERMISSIONS } from "./guards.js";
export { validateStructuredView } from "./view.js";

// Packages released before engines was introduced targeted the 0.1 desktop line.
export const legacyWorkbenchRange = ">=0.1.0 <0.2.0";
export const MAX_PACKAGE_BYTES = 2 * 1024 * 1024;
export const MAX_SOURCE_CHARS = 2 * 1024 * 1024;

export function parseEngines(engines: unknown): Engines | undefined {
  if (engines === undefined) return undefined;
  const range = isRecord(engines) && engines.workbench;
  if (typeof range !== "string" || !range.trim() || range.length > 160 || !semver.validRange(range)) {
    throw new Error("engines.workbench 需要有效的 SemVer 版本范围");
  }
  return { workbench: range.trim() };
}

export function supportsWorkbench(version: string, engines?: Engines) {
  return semver.satisfies(version, engines?.workbench ?? legacyWorkbenchRange);
}

export function readExtensionMetadata(value: unknown) {
  check(isRecord(value) && value.apiVersion === 2 && value.kind === "extension" && value.trial === false, "API 2 / extension / trial");
  const engines = parseEngines(value.engines);
  const idPattern = /^[a-z][a-z0-9.-]{0,79}$/;
  const id = textField(value, "id", 80);
  const version = textField(value, "version", 32);
  check(idPattern.test(id) && /^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(version), "id / version");
  const runtimeRaw = value.runtime ?? "sandbox";
  check(runtimeRaw === "sandbox" || runtimeRaw === "host", "runtime 仅支持 sandbox 或 host");
  const runtime: RuntimeKind = runtimeRaw;
  const permissions = parsePermissions(value.permissions, runtime);
  const settings = parseSettingsSchema(value.settings);
  check(Array.isArray(value.contributions) && value.contributions.length > 0 && value.contributions.length <= 16, "contributions");
  const ids = new Set<string>();
  const contributions = value.contributions.map((item: unknown): ContributionMetadata => {
    check(isRecord(item), "contribution");
    const cid = textField(item, "id", 80);
    check(idPattern.test(cid) && !ids.has(cid), "贡献 ID 无效或重复");
    ids.add(cid);
    return { id: cid, slot: textField(item, "slot", 80), type: textField(item, "type", 80), title: textField(item, "title", 100) };
  });
  return {
    apiVersion: 2 as const,
    kind: "extension" as const,
    trial: false as const,
    ...(engines && { engines }),
    ...(value.runtime !== undefined && { runtime }),
    ...(permissions && { permissions }),
    ...(settings && { settings }),
    id,
    version,
    name: textField(value, "name", 80),
    publisher: textField(value, "publisher", 120),
    description: textField(value, "description", 2000),
    contributions,
  };
}

export function validateExtensionHeader(value: unknown): Omit<Extension, "source"> {
  const header = readExtensionMetadata(value);
  const validSlots = new Set<string>(VALID_SLOTS);
  const contributions = header.contributions.map(({ id, slot, type, title }): Contribution => {
    if (!validSlots.has(slot)) throw new Error("未知扩展点 " + slot);
    if (type !== "panel" && type !== "markdown") throw new Error("未知能力 " + type);
    return { id, slot: slot as Slot, type, title };
  });
  return { ...header, contributions };
}

export function validatePlugin(value: unknown): Extension {
  const header = validateExtensionHeader(value);
  if (!isRecord(value) || typeof value.source !== "string" || !value.source.trim() || value.source.length > MAX_SOURCE_CHARS) {
    throw new Error("插件清单无效：source");
  }
  const result = { ...header, source: value.source };
  if (new TextEncoder().encode(JSON.stringify(result)).length > MAX_PACKAGE_BYTES) {
    throw new Error("插件包超过 2 MiB");
  }
  return result;
}
