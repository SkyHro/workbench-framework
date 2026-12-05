import type { ComponentType, ReactNode } from "react";
import { setRegisteredNavMeta } from "./navigation-meta";

export interface AppSubpage {
  id: string;
  label: string;
  count?: () => number;
  subscribe?: (listener: () => void) => () => void;
}

export interface AppRenderContext {
  page: string;
  nav: (page: string) => void;
  selected: string;
  setSelected: (id: string) => void;
}

export interface AppPrimaryNav {
  id: string;
  label: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  defaultPage?: string;
  subpages?: AppSubpage[];
  render: (ctx: AppRenderContext) => ReactNode;
}

export interface AppSearchEntry {
  id: string;
  label: string;
  hint: string;
  kind: string;
  keywords: string;
  action: () => void;
}

export interface WorkbenchAppConfig {
  defaultPage: string;
  navItems: AppPrimaryNav[];
  extraMessages?: Record<string, string>;
  searchEntries?: () => AppSearchEntry[];
  onInit?: () => (() => void) | void;
  onNavigate?: (page: string) => void;
  onExtensionRefresh?: () => void | Promise<void>;
}

let registeredConfig: WorkbenchAppConfig | null = null;

export function setAppConfig(config: WorkbenchAppConfig | null): void {
  registeredConfig = config;
  setRegisteredNavMeta(config ? config.navItems : null);
}

export function getAppConfig(): WorkbenchAppConfig | null {
  return registeredConfig;
}
