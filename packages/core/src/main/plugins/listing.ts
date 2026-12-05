import { comparePluginVersions } from "@skyhro/workbench-plugin-contract/version";
import type { Header, Manifest } from "@skyhro/workbench-plugin-contract";
import type { PermissionKind } from "@skyhro/workbench-plugin-sdk";
import type { SettingValues } from "./storage";

export type PluginAction =
  | "install"
  | "enable"
  | "disable"
  | "rollback"
  | "uninstall"
  | "select";

export interface Listing {
  manifest: Header;
  installed: Manifest | null;
  enabled: boolean;
  previous: string | null;
  local: boolean;
  available: boolean;
  clientVersion: string;
  compatible: boolean;
  requiredClient: string;
  installedCompatible: boolean;
  rollbackCompatible: boolean;
  devMounted?: { dir: string; entry: string };
  grantedPermissions?: PermissionKind[];
  settings?: SettingValues;
}

export function hasPluginUpdate({ manifest, installed, compatible, installedCompatible, devMounted }: Listing) {
  if (!installed || devMounted) return false;
  return comparePluginVersions(manifest.version, installed.version) > 0 ||
    (!installedCompatible && compatible && installed.version !== manifest.version);
}
