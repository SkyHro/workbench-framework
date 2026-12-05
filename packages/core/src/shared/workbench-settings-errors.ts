export const MISSING_SETTINGS_IPC_MESSAGE = "工作台主进程尚未加载配置导入/导出接口，请重启工作台后重试";

const ELECTRON_IPC_PREFIX = /^Error invoking remote method 'desk:[^']+':\s*(?:Error:\s*)?/;
const MISSING_SETTINGS_HANDLER = /No handler registered for 'desk:(?:export|import)WorkbenchSettings'/;

/**
 * 格式化设置导入/导出过程中的主进程与本地异常，屏蔽 Electron IPC 包装前缀。
 */
export function formatWorkbenchSettingsError(error: unknown, fallback: string): string {
  const raw = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  if (!raw.trim()) return fallback;
  if (MISSING_SETTINGS_HANDLER.test(raw)) return MISSING_SETTINGS_IPC_MESSAGE;
  const cleaned = raw.replace(ELECTRON_IPC_PREFIX, "").trim();
  return cleaned || fallback;
}
