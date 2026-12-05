import { screen, type BrowserWindow, type Rectangle } from "electron";
import * as fs from "node:fs";
import * as path from "node:path";

export interface WindowBoundsState {
  x?: number;
  y?: number;
  width: number;
  height: number;
  maximized?: boolean;
}

const DEFAULT_BOUNDS: WindowBoundsState = { width: 1150, height: 800 };

function validBounds(raw: unknown): WindowBoundsState | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Partial<WindowBoundsState>;
  const width = typeof candidate.width === "number" && Number.isFinite(candidate.width) ? Math.round(candidate.width) : 0;
  const height = typeof candidate.height === "number" && Number.isFinite(candidate.height) ? Math.round(candidate.height) : 0;
  if (width < 660 || height < 480) return null;
  const state: WindowBoundsState = { width, height, maximized: Boolean(candidate.maximized) };
  if (typeof candidate.x === "number" && Number.isFinite(candidate.x) && typeof candidate.y === "number" && Number.isFinite(candidate.y)) {
    const rect: Rectangle = { x: Math.round(candidate.x), y: Math.round(candidate.y), width, height };
    const area = screen.getDisplayMatching(rect).workArea;
    const overlapX = Math.max(0, Math.min(rect.x + rect.width, area.x + area.width) - Math.max(rect.x, area.x));
    const overlapY = Math.max(0, Math.min(rect.y + rect.height, area.y + area.height) - Math.max(rect.y, area.y));
    if (overlapX >= 120 && overlapY >= 80) {
      state.x = rect.x;
      state.y = rect.y;
    }
  }
  return state;
}

export function loadWindowBounds(userDataDir: string): WindowBoundsState {
  try {
    const raw = fs.readFileSync(path.join(userDataDir, "window-bounds.json"), "utf8");
    return validBounds(JSON.parse(raw)) ?? { ...DEFAULT_BOUNDS };
  } catch {
    return { ...DEFAULT_BOUNDS };
  }
}

export function trackWindowBounds(win: BrowserWindow, userDataDir: string): void {
  const file = path.join(userDataDir, "window-bounds.json");
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastNormal = win.getNormalBounds();

  const write = () => {
    if (win.isDestroyed()) return;
    if (!win.isMaximized() && !win.isFullScreen()) lastNormal = win.getBounds();
    const payload: WindowBoundsState = {
      x: lastNormal.x,
      y: lastNormal.y,
      width: Math.max(660, lastNormal.width),
      height: Math.max(480, lastNormal.height),
      maximized: win.isMaximized(),
    };
    try {
      fs.writeFileSync(file, JSON.stringify(payload));
    } catch { /* Best-effort window state persistence. */ }
  };

  const schedule = () => {
    if (!win.isMaximized() && !win.isFullScreen()) lastNormal = win.getBounds();
    if (timer) clearTimeout(timer);
    timer = setTimeout(write, 250);
  };

  win.on("resize", schedule);
  win.on("move", schedule);
  win.on("maximize", schedule);
  win.on("unmaximize", schedule);
  win.on("close", () => {
    if (timer) clearTimeout(timer);
    write();
  });
}
