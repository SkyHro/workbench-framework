import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  computeArcoPaletteTokens,
  computeContrastInk,
  computeSurfaceTokens,
  contrastRatio,
  hexToRgbTriplet,
} from "../src/renderer/app/arco-theme.ts";
import { initialWindowBackgroundColor } from "../src/shared/workbench-settings.ts";

test("hexToRgbTriplet 与 computeArcoPaletteTokens 正确将默认黑白及插件主题色映射为 ArcoDesign RGB 三元组变量", () => {
  assert.equal(hexToRgbTriplet("#111111"), "17, 17, 17");
  assert.equal(hexToRgbTriplet("#ffffff"), "255, 255, 255");
  assert.equal(hexToRgbTriplet("#006b63"), "0, 107, 99");
  assert.equal(hexToRgbTriplet("#abc"), "170, 187, 204");
  assert.equal(hexToRgbTriplet("invalid"), null);

  const light = computeArcoPaletteTokens("#111111", false);
  assert.equal(light["--arcoblue-6"], "17, 17, 17");
  assert.equal(light["--primary-6"], "var(--arcoblue-6)");
  assert.equal(light["--primary-ink"], "#ffffff");
  assert.ok(light["--arcoblue-1"]);
  assert.ok(light["--arcoblue-7"]);

  const dark = computeArcoPaletteTokens("#ffffff", true);
  assert.equal(dark["--arcoblue-6"], "255, 255, 255");
  assert.equal(dark["--primary-6"], "var(--arcoblue-6)");
  assert.equal(dark["--primary-ink"], "#111111");
  assert.notEqual(dark["--arcoblue-1"], light["--arcoblue-1"]);

  assert.equal(computeArcoPaletteTokens("invalid", false)["--arcoblue-6"], "17, 17, 17");
  assert.equal(computeArcoPaletteTokens("invalid", true)["--arcoblue-6"], "255, 255, 255");
});

test("computeContrastInk 与插件 4 套配色在浅/深色下均保证 >= 4.5:1 对比度", () => {
  const palettesPath = path.resolve(import.meta.dirname, "../../market/assets/plugins/workbench.palettes-2.0.0.json");
  const pkg = JSON.parse(fs.readFileSync(palettesPath, "utf8")) as {
    variants: Array<{
      name: string;
      light: { bg: string; panel: string; fg: string; muted: string; accent: string; line: string };
      dark: { bg: string; panel: string; fg: string; muted: string; accent: string; line: string };
    }>;
  };

  for (const variant of pkg.variants) {
    for (const dark of [false, true]) {
      const p = dark ? variant.dark : variant.light;
      const tokens = computeArcoPaletteTokens(p.accent, dark);
      const ink = computeContrastInk(p.accent);
      assert.equal(tokens["--primary-ink"], ink, `${variant.name} (${dark ? "dark" : "light"}) --primary-ink`);
      assert.ok(
        contrastRatio(ink, p.accent) >= 4.5,
        `${variant.name} (${dark ? "dark" : "light"}) primary button contrast >= 4.5`,
      );
      assert.ok(
        contrastRatio(p.accent, p.panel) >= 4.5,
        `${variant.name} (${dark ? "dark" : "light"}) accent on panel >= 4.5`,
      );
      assert.ok(
        contrastRatio(p.accent, p.bg) >= 4.5,
        `${variant.name} (${dark ? "dark" : "light"}) accent on bg >= 4.5`,
      );

      // Verify --arcoblue-1 tint vs --arcoblue-6 text (used by <Tag color="arcoblue">)
      const [r1, g1, b1] = tokens["--arcoblue-1"].split(",").map((s) => Number(s.trim()));
      const tintHex = `#${[r1, g1, b1].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
      assert.ok(
        contrastRatio(p.accent, tintHex) >= 4.5,
        `${variant.name} (${dark ? "dark" : "light"}) Tag arcoblue contrast >= 4.5`,
      );
    }
  }
});

test("computeSurfaceTokens 补全深浅色与插件主题的 Arco 表面、菜单与次级交互变量", () => {
  const monoDark = computeSurfaceTokens(null, true);
  assert.equal(monoDark["--color-bg-1"], "#111113");
  assert.equal(monoDark["--color-bg-popup"], "#1f1f23");
  assert.ok(monoDark["--color-bg-4"]);
  assert.ok(monoDark["--color-bg-5"]);
  assert.ok(monoDark["--color-menu-light-bg"]);
  assert.ok(monoDark["--color-secondary"]);

  const indigoDark = computeSurfaceTokens(
    { bg: "#171c2c", panel: "#242b40", fg: "#f1f3ff", muted: "#b5bfd9", accent: "#a7bcff", line: "#52607c" },
    true,
  );
  assert.equal(indigoDark["--color-bg-1"], "#171c2c");
  assert.equal(indigoDark["--color-bg-2"], "#242b40");
  assert.notEqual(indigoDark["--color-bg-4"], "#313132");
  assert.notEqual(indigoDark["--color-bg-5"], "#373739");
  assert.equal(indigoDark["--color-menu-light-bg"], "transparent");
  assert.equal(indigoDark["--color-menu-dark-bg"], "transparent");
  assert.ok(indigoDark["--color-secondary"]);
  assert.ok(indigoDark["--color-tooltip-bg"]);
});

test("initialWindowBackgroundColor 根据深浅色返回对应的窗口初始背景色", () => {
  assert.equal(initialWindowBackgroundColor(false), "#f2f2f4");
  assert.equal(initialWindowBackgroundColor(true), "#111113");
});

test("dist/esm/renderer/style.css 内置全量组件与 Arco 样式且产物无散落 CSS 导入", () => {
  const distRenderer = path.resolve(import.meta.dirname, "../dist/esm/renderer");
  const bundledCss = fs.readFileSync(path.join(distRenderer, "style.css"), "utf8");
  for (const selector of [
    ".arco-btn",
    ".workbench-settings-modal",
    ".settings-theme-chip",
    ".market-filter-chip",
    ".category-picker-popover",
    "[data-sketch]",
    ".support-toast",
  ]) {
    assert.ok(bundledCss.includes(selector), `style.css 缺少选择器 ${selector}`);
  }

  const walk = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      return entry.isDirectory() ? walk(full) : [full];
    });
  for (const file of walk(distRenderer)) {
    if (!/\.(?:js|d\.ts)$/.test(file)) continue;
    const text = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(text, /import\s+["']\.\/[^"']+\.css["']/, `${path.relative(distRenderer, file)} 不应残留相对 CSS 导入`);
  }
});
