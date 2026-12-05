import type { PermissionKind, PermissionSpec, SettingField } from "./types.js";

export const VALID_SLOTS = [
  "item.detail",
  "item.actions",
  "workspace.overview",
  "workbench.page",
] as const;

export const VALID_PERMISSIONS: readonly PermissionKind[] = [
  "fs.read",
  "fs.write",
  "process.exec",
  "net",
  "workbench.write",
];

const VALID_SETTING_TYPES = ["string", "number", "boolean", "select", "path"] as const;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error("插件清单无效：" + message);
}

export function textField(obj: Record<string, unknown>, key: string, max: number): string {
  const value = obj[key];
  check(typeof value === "string" && value.trim() && value.length <= max, key);
  return value.trim();
}

export function parsePermissions(raw: unknown, runtime: "sandbox" | "host"): PermissionSpec[] | undefined {
  if (raw === undefined) return undefined;
  check(Array.isArray(raw) && raw.length <= 16, "permissions");
  if (runtime !== "host" && raw.length > 0) {
    throw new Error("sandbox 运行时不允许声明宿主权限，请改用 runtime: \"host\"");
  }
  const seen = new Set<string>();
  return raw.map((item) => {
    check(isRecord(item), "permission");
    const kind = textField(item, "kind", 40) as PermissionKind;
    if (!VALID_PERMISSIONS.includes(kind)) throw new Error("未知权限类型 " + kind);
    const scope = item.scope === undefined ? undefined : textField(item, "scope", 240);
    const reason = item.reason === undefined ? undefined : textField(item, "reason", 200);
    const key = kind + "::" + (scope ?? "");
    check(!seen.has(key), "重复权限声明 " + kind);
    seen.add(key);
    return { kind, ...(reason ? { reason } : {}), ...(scope ? { scope } : {}) };
  });
}

export function parseSettingsSchema(raw: unknown): SettingField[] | undefined {
  if (raw === undefined) return undefined;
  check(Array.isArray(raw) && raw.length <= 32, "settings");
  const ids = new Set<string>();
  return raw.map((item) => {
    check(isRecord(item), "setting");
    const id = textField(item, "id", 64);
    check(/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(id) && !ids.has(id), "配置项 ID 无效或重复");
    ids.add(id);
    const label = textField(item, "label", 80);
    const type = textField(item, "type", 20) as SettingField["type"];
    check(VALID_SETTING_TYPES.includes(type), "未知配置类型 " + type);
    const description = item.description === undefined ? undefined : textField(item, "description", 240);
    let options: string[] | undefined;
    if (type === "select") {
      check(Array.isArray(item.options) && item.options.length > 0 && item.options.length <= 32, "select options");
      options = item.options.map((opt) => {
        check(typeof opt === "string" && opt.trim() && opt.length <= 80, "select option");
        return opt;
      });
    }
    const defaultValue = item.defaultValue;
    if (defaultValue !== undefined) {
      const ok = (type === "number" && typeof defaultValue === "number" && Number.isFinite(defaultValue))
        || (type === "boolean" && typeof defaultValue === "boolean")
        || ((type === "string" || type === "path" || type === "select") && typeof defaultValue === "string");
      check(ok, "配置项默认值类型不匹配 " + id);
    }
    return {
      id, label, type,
      ...(description ? { description } : {}),
      ...(options ? { options } : {}),
      ...(defaultValue !== undefined ? { defaultValue } : {}),
      ...(typeof item.required === "boolean" ? { required: item.required } : {}),
    };
  });
}
