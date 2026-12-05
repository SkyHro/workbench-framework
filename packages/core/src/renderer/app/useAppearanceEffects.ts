import { useLayoutEffect, useRef } from "react";
import { useCatalog } from "../features/plugins/catalog-store";
import { useAppearance } from "./appearance-store";
import { computeArcoPaletteTokens, computeSurfaceTokens } from "./arco-theme";
import { useNavigationStore } from "./navigation-store";

export function useAppearanceEffects() {
  const dark = useAppearance((state) => state.dark);
  const page = useNavigationStore((state) => state.page);
  const preview = useCatalog((state) => state.preview);
  const installedTheme = useCatalog(({ plugins }) =>
    plugins.find((p) => p.enabled && p.installed?.kind === "appearance.theme")?.installed,
  );
  const hasSketchStyle = useCatalog(({ plugins }) =>
    plugins.some((p) => p.enabled && p.installed?.kind === "appearance.style" && p.installed.preset === "sketch"),
  );
  const theme = (page === "插件市场" && preview) || installedTheme;

  const previousDark = useRef(dark);
  useLayoutEffect(() => {
    const element = document.documentElement;
    element.toggleAttribute("data-theme-motion", previousDark.current !== dark);
    element.toggleAttribute("data-sketch", hasSketchStyle);
    element.dataset.mode = dark ? "dark" : "light";
    if (dark) document.body.setAttribute("arco-theme", "dark");
    else document.body.removeAttribute("arco-theme");
    previousDark.current = dark;

    const palette = theme?.kind === "appearance.theme" ? (dark ? theme.dark : theme.light) : null;
    element.toggleAttribute("data-monochrome", !palette);
    const arcoPrimary = palette ? palette.accent : (dark ? "#ffffff" : "#111111");
    const arcoTokens = computeArcoPaletteTokens(arcoPrimary, dark);
    const colorTokens = palette
      ? {
          bg: palette.bg,
          panel: palette.panel,
          ink: palette.fg,
          muted: palette.muted,
          accent: palette.accent,
          edge: palette.line,
        }
      : {};
    const surfaceTokens = computeSurfaceTokens(palette, dark);

    for (const [key, value] of Object.entries(arcoTokens)) {
      document.body.style.setProperty(key, value);
      element.style.setProperty(key, value);
    }
    for (const [key, value] of Object.entries(colorTokens)) {
      element.style.setProperty("--" + key, value);
    }
    for (const [key, value] of Object.entries(surfaceTokens)) {
      document.body.style.setProperty(key, value);
      element.style.setProperty(key, value);
    }

    return () => {
      element.removeAttribute("data-monochrome");
      for (const key of Object.keys(arcoTokens)) {
        document.body.style.removeProperty(key);
        element.style.removeProperty(key);
      }
      for (const key of Object.keys(colorTokens)) {
        element.style.removeProperty("--" + key);
      }
      for (const key of Object.keys(surfaceTokens)) {
        document.body.style.removeProperty(key);
        element.style.removeProperty(key);
      }
    };
  }, [theme, dark, hasSketchStyle]);
}
