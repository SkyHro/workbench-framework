import { execFileSync } from "node:child_process";
import { cp, rm, writeFile } from "node:fs/promises";
import path from "node:path";

interface DesktopManifest {
  name: string;
  productName: string;
  version: string;
  main: string;
}

export async function stageDesktopApp(root: string, stage: string, manifest: DesktopManifest): Promise<void> {
  const files = [
    "package.json",
    "pnpm-workspace.yaml",
    "pnpm-lock.yaml",
    "packages/core/package.json",
    "packages/core/dist",
    "packages/desktop/package.json",
    "packages/desktop/dist",
    "packages/market/package.json",
    "packages/plugin-contract/package.json",
    "packages/plugin-contract/assets/catalog.json",
    "packages/plugin-contract/dist",
    "packages/plugin-sdk/package.json",
    "packages/plugin-sdk/dist",
  ];
  for (const file of files) {
    await cp(path.join(root, file), path.join(stage, file), { recursive: true });
  }
  const installArgs = [
    "install",
    "--prod",
    "--frozen-lockfile",
    "--ignore-scripts",
    "--config.node-linker=hoisted",
    "--filter",
    "@skyhro/workbench-desktop...",
  ];
  if (process.env.npm_execpath && /\.[cm]?js$/i.test(process.env.npm_execpath)) {
    execFileSync(process.execPath, [process.env.npm_execpath, ...installArgs], { cwd: stage, stdio: "inherit" });
  } else {
    execFileSync("pnpm", installArgs, { cwd: stage, stdio: "inherit", shell: process.platform === "win32" });
  }
  const { name, productName, version, main } = manifest;
  await writeFile(path.join(stage, "package.json"), JSON.stringify({
    name,
    productName,
    version,
    main: "packages/desktop/" + main,
  }));
  await rm(path.join(stage, "node_modules/@skyhro/workbench-desktop"), { force: true });
}
