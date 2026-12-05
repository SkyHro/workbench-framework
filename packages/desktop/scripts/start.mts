import { resolve as resolvePath } from "node:path";
import { createRequire } from "node:module";
import { execFileSync, spawn } from "node:child_process";
import { copyFileSync, lstatSync, mkdirSync, readdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import os from "node:os";

const require = createRequire(import.meta.url);
const desktopRoot = resolvePath(import.meta.dirname, "..");

function removeEntry(targetPath: string) {
  try {
    if (lstatSync(targetPath).isSymbolicLink()) unlinkSync(targetPath);
    else rmSync(targetPath, { recursive: true, force: true });
  } catch {}
}

function syncSymlink(target: string, linkPath: string) {
  removeEntry(linkPath);
  symlinkSync(target, linkPath);
}

function copyCleanFile(source: string, target: string) {
  removeEntry(target);
  copyFileSync(source, target);
}

function copyDirectory(source: string, target: string) {
  removeEntry(target);
  try {
    execFileSync("cp", ["-cR", source, target], { stdio: "ignore" });
  } catch {
    execFileSync("cp", ["-R", source, target]);
  }
}

function resolveMacDevExecutable(electronExec: string): string {
  const manifest = require("../package.json") as { productName?: string; version: string };
  const appName = manifest.productName || "Workbench";
  const electronContents = resolvePath(electronExec, "../..");
  const bundleRoot = resolvePath(os.tmpdir(), "workbench-dev", "Workbench.app");
  const contents = resolvePath(bundleRoot, "Contents");
  const macosDir = resolvePath(contents, "MacOS");
  const resourcesDir = resolvePath(contents, "Resources");
  const execTarget = resolvePath(macosDir, "Workbench");

  mkdirSync(macosDir, { recursive: true });
  mkdirSync(resourcesDir, { recursive: true });
  copyCleanFile(electronExec, execTarget);
  copyDirectory(resolvePath(electronContents, "Frameworks"), resolvePath(contents, "Frameworks"));

  for (const entry of readdirSync(resolvePath(electronContents, "Resources"))) {
    if (entry === "electron.icns") continue;
    const source = resolvePath(electronContents, "Resources", entry);
    const target = resolvePath(resourcesDir, entry);
    if (entry.endsWith(".asar")) copyCleanFile(source, target);
    else syncSymlink(source, target);
  }
  copyFileSync(resolvePath(desktopRoot, "assets/workbench.icns"), resolvePath(resourcesDir, "workbench.icns"));
  writeFileSync(resolvePath(contents, "PkgInfo"), "APPL????");

  const plistPath = resolvePath(contents, "Info.plist");
  copyFileSync(resolvePath(electronContents, "Info.plist"), plistPath);
  const replacements: Array<[string, string]> = [
    ["CFBundleExecutable", "Workbench"],
    ["CFBundleName", appName],
    ["CFBundleDisplayName", appName],
    ["CFBundleIconFile", "workbench.icns"],
    ["CFBundleIdentifier", "com.workbench.desktop.dev"],
    ["CFBundleShortVersionString", manifest.version],
    ["CFBundleVersion", manifest.version],
  ];
  for (const [key, val] of replacements) {
    execFileSync("plutil", ["-replace", key, "-string", val, plistPath]);
  }
  return execTarget;
}

async function startLocalMarket() {
  const { serve, sharedOptions } = await import("@skyhro/workbench-market/server");
  const options = sharedOptions();
  const market = await serve(0, undefined, options);
  return { ...market, id: "dev:" + resolvePath(options.database) };
}

(async () => {
  const isWeb = process.argv.includes("--web");
  const address = process.env.WORKBENCH_MARKET_URL || require("../dist/main/market-source.json").url;
  const local = address ? null : await startLocalMarket();
  if (local) console.log("插件市场", local.url);
  const cmd = isWeb ? process.execPath : (process.platform === "darwin" ? resolveMacDevExecutable(require("electron") as string) : require("electron") as string);
  const args = isWeb ? [resolvePath(desktopRoot, "dist/main/web.js")] : [desktopRoot];
  const child = spawn(cmd, args, {
    stdio: "inherit",
    env: {
      ...process.env,
      WORKBENCH_DEV_MARKET_ID: local?.id ?? "",
      WORKBENCH_MARKET_URL: local?.url ?? address,
    },
  });
  child.on("close", (code) => {
    local?.server.close();
    process.exitCode = code ?? 1;
  });
  child.on("error", (error) => {
    local?.server.close();
    console.error(error);
    process.exitCode = 1;
  });
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
