export function comparePluginVersions(left: string, right: string) {
  return left.localeCompare(right, "en", { numeric: true });
}
