export type InstanceSlot = "item.detail" | "item.actions";
export type GlobalSlot = "workspace.overview" | "workbench.page";
export type Slot = InstanceSlot | GlobalSlot;

export type RuntimeKind = "sandbox" | "host";
export type PermissionKind = "fs.read" | "fs.write" | "process.exec" | "net" | "workbench.write";
export type Tone = "ok" | "warn" | "issue" | "info";

export interface PermissionSpec {
  kind: PermissionKind;
  reason?: string;
  scope?: string;
}

export interface SettingField {
  id: string;
  label: string;
  type: "string" | "number" | "boolean" | "select" | "path";
  description?: string;
  defaultValue?: string | number | boolean;
  options?: string[];
  required?: boolean;
}

export interface Contribution {
  id: string;
  slot: Slot;
  type: "panel" | "markdown";
  title: string;
}

export type StructuredBlock =
  | { kind: "markdown"; content: string }
  | { kind: "metric"; label: string; value: string | number; unit?: string; tone?: Tone }
  | { kind: "badge"; text: string; tone?: Tone }
  | { kind: "keyValue"; items: { key: string; value: string }[] }
  | { kind: "table"; columns: string[]; rows: (string | number)[][] }
  | { kind: "section"; title: string; collapsible?: boolean; defaultOpen?: boolean; blocks: StructuredBlock[] }
  | { kind: "actions"; items: { id: string; label: string; primary?: boolean; action?: "callback" | "export" | "navigate"; target?: string }[] }
  | {
      kind: "form";
      id: string;
      submitLabel?: string;
      fields: { id: string; label: string; type: "string" | "number" | "boolean" | "select"; defaultValue?: string | number | boolean; options?: string[]; placeholder?: string }[];
    };

export interface StructuredView {
  kind: "structured";
  title?: string;
  blocks: StructuredBlock[];
}

export interface ItemContext {
  id: string;
  name: string;
  description: string;
  category?: string;
  tags: string[];
  metadata?: Record<string, string | number | boolean>;
}

export interface WorkspaceContext {
  items: {
    id: string;
    name: string;
    description: string;
    category?: string;
    tags: string[];
  }[];
}

export interface Context<S extends Slot = "item.detail"> {
  readonly slot: S;
  readonly contributionId: string;
  readonly settings?: Record<string, string | number | boolean>;
  readonly action?: { id: string; formValues?: Record<string, string | number | boolean> };
  readonly item: [S] extends [InstanceSlot] ? ItemContext : ItemContext | undefined;
  readonly workspace?: WorkspaceContext;
}

export interface HostApi {
  storage: {
    get(key: string): Promise<string | null>;
    set(key: string, value: string): Promise<void>;
    delete(key: string): Promise<void>;
    list(): Promise<string[]>;
  };
  workbench: {
    refresh(): Promise<void>;
    navigate(page: string, targetId?: string): Promise<void>;
    notify(message: string): Promise<void>;
  };
}

export interface Engines { workbench: string }

export interface Extension {
  engines?: Engines;
  apiVersion: 2;
  kind: "extension";
  trial: false;
  id: string;
  version: string;
  name: string;
  publisher: string;
  description: string;
  runtime?: RuntimeKind;
  permissions?: PermissionSpec[];
  settings?: SettingField[];
  contributions: Contribution[];
  source: string;
}

export type PluginOutput = string | StructuredView;
export type Activate<S extends Slot = Slot> = (context: Context<S>, api?: HostApi) => PluginOutput | Promise<PluginOutput>;
export interface ContributionMetadata { id: string; slot: string; type: string; title: string }
