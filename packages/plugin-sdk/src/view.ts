import { check, isRecord, textField } from "./guards.js";
import type { StructuredBlock, StructuredView, Tone } from "./types.js";

const VALID_TONES = new Set<Tone>(["ok", "warn", "issue", "info"]);
const VALID_KINDS = new Set([
  "markdown",
  "metric",
  "badge",
  "keyValue",
  "table",
  "section",
  "actions",
  "form",
]);

function optTone(obj: Record<string, unknown>): Tone | undefined {
  if (obj.tone === undefined) return undefined;
  check(typeof obj.tone === "string" && VALID_TONES.has(obj.tone as Tone), "积木 tone 无效");
  return obj.tone as Tone;
}

function validateBlock(raw: unknown, depth: number): StructuredBlock {
  check(depth <= 3, "StructuredView section 嵌套过深");
  check(isRecord(raw) && typeof raw.kind === "string", "积木必须为对象");
  if (!VALID_KINDS.has(raw.kind)) throw new Error("未知积木类型 " + raw.kind);

  switch (raw.kind) {
    case "markdown":
      check(typeof raw.content === "string" && raw.content.length <= 48000, "markdown content");
      return { kind: "markdown", content: raw.content };
    case "metric": {
      const label = textField(raw, "label", 80);
      const val = raw.value;
      check(typeof val === "string" || (typeof val === "number" && Number.isFinite(val)), "metric value");
      const unit = raw.unit === undefined ? undefined : textField(raw, "unit", 24);
      const tone = optTone(raw);
      return { kind: "metric", label, value: val, ...(unit ? { unit } : {}), ...(tone ? { tone } : {}) };
    }
    case "badge": {
      const tone = optTone(raw);
      return { kind: "badge", text: textField(raw, "text", 60), ...(tone ? { tone } : {}) };
    }
    case "keyValue": {
      check(Array.isArray(raw.items) && raw.items.length <= 64, "keyValue items");
      const items = raw.items.map((item) => {
        check(isRecord(item), "keyValue item");
        return { key: textField(item, "key", 80), value: String(item.value ?? "") };
      });
      return { kind: "keyValue", items };
    }
    case "table": {
      check(Array.isArray(raw.columns) && raw.columns.length > 0 && raw.columns.length <= 16, "table columns");
      const columns = raw.columns.map((c) => {
        check(typeof c === "string" && c.length <= 80, "table column");
        return c;
      });
      check(Array.isArray(raw.rows) && raw.rows.length <= 500, "table rows");
      const rows = raw.rows.map((r) => {
        check(Array.isArray(r) && r.length === columns.length, "table row length");
        return r.map((cell) => {
          check(typeof cell === "string" || typeof cell === "number", "table cell");
          return cell;
        });
      });
      return { kind: "table", columns, rows };
    }
    case "section": {
      check(Array.isArray(raw.blocks) && raw.blocks.length <= 32, "section blocks");
      return {
        kind: "section",
        title: textField(raw, "title", 120),
        ...(typeof raw.collapsible === "boolean" ? { collapsible: raw.collapsible } : {}),
        ...(typeof raw.defaultOpen === "boolean" ? { defaultOpen: raw.defaultOpen } : {}),
        blocks: raw.blocks.map((b) => validateBlock(b, depth + 1)),
      };
    }
    case "actions": {
      check(Array.isArray(raw.items) && raw.items.length > 0 && raw.items.length <= 12, "actions items");
      const items = raw.items.map((item) => {
        check(isRecord(item), "action item");
        const id = textField(item, "id", 64);
        const label = textField(item, "label", 60);
        const actionRaw = item.action;
        let action: "callback" | "export" | "navigate" | undefined;
        if (actionRaw !== undefined) {
          check(actionRaw === "callback" || actionRaw === "export" || actionRaw === "navigate", "action type");
          action = actionRaw;
        }
        const target = item.target === undefined ? undefined : textField(item, "target", 120);
        return {
          id, label,
          ...(typeof item.primary === "boolean" ? { primary: item.primary } : {}),
          ...(action ? { action } : {}),
          ...(target ? { target } : {}),
        };
      });
      return { kind: "actions", items };
    }
    case "form": {
      const id = textField(raw, "id", 64);
      check(Array.isArray(raw.fields) && raw.fields.length > 0 && raw.fields.length <= 16, "form fields");
      const fields = raw.fields.map((f) => {
        check(isRecord(f), "form field");
        const fid = textField(f, "id", 64);
        const label = textField(f, "label", 80);
        const type = textField(f, "type", 16) as "string" | "number" | "boolean" | "select";
        check(["string", "number", "boolean", "select"].includes(type), "form field type");
        return {
          id: fid, label, type,
          ...(Array.isArray(f.options) ? { options: f.options.map(String) } : {}),
          ...(f.defaultValue !== undefined ? { defaultValue: f.defaultValue as string | number | boolean } : {}),
          ...(typeof f.placeholder === "string" ? { placeholder: f.placeholder } : {}),
        };
      });
      const submitLabel = raw.submitLabel === undefined ? undefined : textField(raw, "submitLabel", 40);
      return { kind: "form", id, ...(submitLabel ? { submitLabel } : {}), fields };
    }
  }
  throw new Error("未知积木类型");
}

export function validateStructuredView(raw: unknown): StructuredView {
  check(isRecord(raw) && raw.kind === "structured", "StructuredView kind 必须为 structured");
  check(Array.isArray(raw.blocks) && raw.blocks.length <= 64, "StructuredView blocks 必须为数组");
  const title = raw.title === undefined ? undefined : textField(raw, "title", 120);
  const view: StructuredView = {
    kind: "structured",
    ...(title ? { title } : {}),
    blocks: raw.blocks.map((b) => validateBlock(b, 0)),
  };
  if (new TextEncoder().encode(JSON.stringify(view)).length > 512 * 1024) {
    throw new Error("StructuredView 体积超过 512 KiB");
  }
  return view;
}
