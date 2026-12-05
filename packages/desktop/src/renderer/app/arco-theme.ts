export interface ThemePaletteSurface {
  bg: string;
  panel: string;
  fg: string;
  muted: string;
  accent: string;
  line: string;
}

function parseHex(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return null;
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(fgHex: string, bgHex: string): number {
  const fg = parseHex(fgHex);
  const bg = parseHex(bgHex);
  if (!fg || !bg) return 1;
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function computeContrastInk(bgHex: string, darkInk = "#111111", lightInk = "#ffffff"): string {
  return contrastRatio(darkInk, bgHex) >= contrastRatio(lightInk, bgHex) ? darkInk : lightInk;
}

export function hexToRgbTriplet(hex: string): string | null {
  const rgb = parseHex(hex);
  return rgb ? `${rgb[0]}, ${rgb[1]}, ${rgb[2]}` : null;
}

function mixRgb(base: [number, number, number], target: [number, number, number], weight: number): string {
  const r = Math.round(base[0] * (1 - weight) + target[0] * weight);
  const g = Math.round(base[1] * (1 - weight) + target[1] * weight);
  const b = Math.round(base[2] * (1 - weight) + target[2] * weight);
  return `${r}, ${g}, ${b}`;
}

export function computeArcoPaletteTokens(accentHex: string, dark: boolean): Record<string, string> {
  const fallbackHex = dark ? "#ffffff" : "#111111";
  const parsed = parseHex(accentHex);
  const base = parsed ?? (dark ? [255, 255, 255] : [17, 17, 17]);
  const resolvedHex = parsed ? accentHex : fallbackHex;
  const white: [number, number, number] = [255, 255, 255];
  const darkBase: [number, number, number] = [23, 23, 26];
  const black: [number, number, number] = [0, 0, 0];

  const steps: Record<number, string> = dark
    ? {
        1: mixRgb(base, darkBase, 0.84),
        2: mixRgb(base, darkBase, 0.72),
        3: mixRgb(base, darkBase, 0.56),
        4: mixRgb(base, darkBase, 0.38),
        5: mixRgb(base, darkBase, 0.14),
        6: `${base[0]}, ${base[1]}, ${base[2]}`,
        7: mixRgb(base, white, 0.18),
      }
    : {
        1: mixRgb(base, white, 0.92),
        2: mixRgb(base, white, 0.78),
        3: mixRgb(base, white, 0.56),
        4: mixRgb(base, white, 0.36),
        5: mixRgb(base, white, 0.18),
        6: `${base[0]}, ${base[1]}, ${base[2]}`,
        7: mixRgb(base, black, 0.18),
      };

  const tokens: Record<string, string> = {};
  for (let i = 1; i <= 7; i++) {
    tokens[`--arcoblue-${i}`] = steps[i];
    tokens[`--primary-${i}`] = `var(--arcoblue-${i})`;
  }
  tokens["--link-6"] = "var(--arcoblue-6)";
  tokens["--primary-ink"] = computeContrastInk(resolvedHex);
  return tokens;
}

const defaultSurfaceTokens = {
  light: {
    "--color-bg-1": "#f2f2f4",
    "--color-bg-2": "#ffffff",
    "--color-bg-3": "#f7f7f9",
    "--color-bg-4": "#f0f0f3",
    "--color-bg-5": "#ffffff",
    "--color-bg-popup": "#ffffff",
    "--color-bg-white": "#ffffff",
    "--color-text-1": "#111111",
    "--color-text-2": "#3f3f46",
    "--color-text-3": "#52525b",
    "--color-text-4": "#8c8c94",
    "--color-fill-1": "rgba(17, 17, 17, 0.03)",
    "--color-fill-2": "rgba(17, 17, 17, 0.06)",
    "--color-fill-3": "rgba(17, 17, 17, 0.10)",
    "--color-fill-4": "rgba(17, 17, 17, 0.15)",
    "--color-secondary": "rgba(17, 17, 17, 0.06)",
    "--color-secondary-hover": "rgba(17, 17, 17, 0.10)",
    "--color-secondary-active": "rgba(17, 17, 17, 0.15)",
    "--color-secondary-disabled": "rgba(17, 17, 17, 0.03)",
    "--color-border": "rgba(17, 17, 17, 0.12)",
    "--color-border-1": "rgba(17, 17, 17, 0.08)",
    "--color-border-2": "rgba(17, 17, 17, 0.13)",
    "--color-border-3": "rgba(17, 17, 17, 0.18)",
    "--color-border-4": "rgba(17, 17, 17, 0.28)",
    "--color-menu-light-bg": "transparent",
    "--color-menu-dark-bg": "transparent",
    "--color-tooltip-bg": "#ffffff",
    "--color-spin-layer-bg": "rgba(255, 255, 255, 0.65)",
    "--surface-card": "#fafafa",
    "--surface-elevated": "#ffffff",
    "--shadow-stage": "-6px 0 22px -12px rgba(0, 0, 0, 0.12)",
    "--shadow-card": "0 1px 4px rgba(0, 0, 0, 0.05), 0 3px 12px -4px rgba(0, 0, 0, 0.06)",
    "--shadow-popover": "0 8px 28px rgba(0, 0, 0, 0.12)",
  },
  dark: {
    "--color-bg-1": "#111113",
    "--color-bg-2": "#18181b",
    "--color-bg-3": "#202024",
    "--color-bg-4": "#27272c",
    "--color-bg-5": "#2c2c32",
    "--color-bg-popup": "#1f1f23",
    "--color-bg-white": "#f4f4f5",
    "--color-text-1": "#f4f4f5",
    "--color-text-2": "#d4d4d8",
    "--color-text-3": "#a1a1aa",
    "--color-text-4": "#71717a",
    "--color-fill-1": "rgba(255, 255, 255, 0.04)",
    "--color-fill-2": "rgba(255, 255, 255, 0.08)",
    "--color-fill-3": "rgba(255, 255, 255, 0.13)",
    "--color-fill-4": "rgba(255, 255, 255, 0.20)",
    "--color-secondary": "rgba(255, 255, 255, 0.08)",
    "--color-secondary-hover": "rgba(255, 255, 255, 0.13)",
    "--color-secondary-active": "rgba(255, 255, 255, 0.20)",
    "--color-secondary-disabled": "rgba(255, 255, 255, 0.04)",
    "--color-border": "rgba(255, 255, 255, 0.12)",
    "--color-border-1": "rgba(255, 255, 255, 0.08)",
    "--color-border-2": "rgba(255, 255, 255, 0.13)",
    "--color-border-3": "rgba(255, 255, 255, 0.18)",
    "--color-border-4": "rgba(255, 255, 255, 0.28)",
    "--color-menu-light-bg": "transparent",
    "--color-menu-dark-bg": "transparent",
    "--color-tooltip-bg": "#1f1f23",
    "--color-spin-layer-bg": "rgba(17, 17, 19, 0.68)",
    "--surface-card": "#1d1d21",
    "--surface-elevated": "#242429",
    "--shadow-stage": "-8px 0 26px -12px rgba(0, 0, 0, 0.55)",
    "--shadow-card": "0 2px 10px rgba(0, 0, 0, 0.28), 0 1px 3px rgba(0, 0, 0, 0.2)",
    "--shadow-popover": "0 12px 32px rgba(0, 0, 0, 0.5)",
  },
} as const;

export function computeSurfaceTokens(palette: ThemePaletteSurface | null, dark: boolean): Record<string, string> {
  const base = defaultSurfaceTokens[dark ? "dark" : "light"];
  if (!palette) return { ...base };

  const bg3 = dark
    ? `color-mix(in srgb, ${palette.panel} 92%, #ffffff)`
    : `color-mix(in srgb, ${palette.panel} 94%, ${palette.bg})`;
  const bgPopup = dark ? `color-mix(in srgb, ${palette.panel} 90%, #ffffff)` : palette.panel;

  return {
    ...base,
    "--color-bg-1": palette.bg,
    "--color-bg-2": palette.panel,
    "--color-bg-3": bg3,
    "--color-bg-4": dark ? `color-mix(in srgb, ${palette.panel} 88%, #ffffff)` : `color-mix(in srgb, ${palette.panel} 90%, ${palette.bg})`,
    "--color-bg-5": bgPopup,
    "--color-bg-popup": bgPopup,
    "--color-bg-white": palette.panel,
    "--color-text-1": palette.fg,
    "--color-text-2": `color-mix(in srgb, ${palette.fg} 68%, ${palette.muted})`,
    "--color-text-3": palette.muted,
    "--color-text-4": `color-mix(in srgb, ${palette.muted} 68%, ${palette.panel})`,
    "--color-fill-1": `color-mix(in srgb, ${palette.fg} 4%, transparent)`,
    "--color-fill-2": `color-mix(in srgb, ${palette.fg} 8%, transparent)`,
    "--color-fill-3": `color-mix(in srgb, ${palette.fg} 13%, transparent)`,
    "--color-fill-4": `color-mix(in srgb, ${palette.fg} 20%, transparent)`,
    "--color-secondary": `color-mix(in srgb, ${palette.fg} 8%, transparent)`,
    "--color-secondary-hover": `color-mix(in srgb, ${palette.fg} 13%, transparent)`,
    "--color-secondary-active": `color-mix(in srgb, ${palette.fg} 20%, transparent)`,
    "--color-secondary-disabled": `color-mix(in srgb, ${palette.fg} 4%, transparent)`,
    "--color-border": `color-mix(in srgb, ${palette.line} 60%, transparent)`,
    "--color-border-1": `color-mix(in srgb, ${palette.line} 42%, transparent)`,
    "--color-border-2": `color-mix(in srgb, ${palette.line} 65%, transparent)`,
    "--color-border-3": `color-mix(in srgb, ${palette.line} 82%, transparent)`,
    "--color-border-4": palette.line,
    "--color-tooltip-bg": bgPopup,
    "--color-spin-layer-bg": `color-mix(in srgb, ${palette.panel} 72%, transparent)`,
    "--surface-card": dark
      ? `color-mix(in srgb, ${palette.panel} 91%, #ffffff)`
      : `color-mix(in srgb, ${palette.panel} 94%, ${palette.bg})`,
    "--surface-elevated": dark ? `color-mix(in srgb, ${palette.panel} 86%, #ffffff)` : palette.panel,
  };
}
