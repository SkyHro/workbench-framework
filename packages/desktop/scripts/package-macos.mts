import { packager } from "@electron/packager";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stageDesktopApp } from "./stage.mts";

if (process.platform !== "darwin" || (process.arch !== "arm64" && process.arch !== "x64")) throw new Error("请在 macOS 上制作此发行包");
const root = fileURLToPath(new URL("../../../", import.meta.url));
const manifest = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
const stage = await mkdtemp(path.join(os.tmpdir(), "workbench-package-"));
const out = path.resolve(import.meta.dirname, "../release");
try {
  await stageDesktopApp(root, stage, manifest);
  const [folder] = await packager({
    dir: stage, out, name: "Workbench", appBundleId: "com.workbench.desktop",
    icon: path.join(root, "packages/desktop/assets/workbench.icns"),
    platform: "darwin", arch: process.arch, electronVersion: manifest.devDependencies.electron,
    electronZipDir: process.env.ELECTRON_ZIP_DIR, prune: false, asar: false, overwrite: true,
  });
  const app = path.join(folder, "Workbench.app");
  execFileSync("codesign", ["--force", "--deep", "--sign", "-", app], { stdio: "inherit" });
  execFileSync("codesign", ["--verify", "--deep", "--strict", app]);
  await mkdir(out, { recursive: true });
  const filename = `workbench-${manifest.version}-macos-${process.arch}.zip`;
  const archive = path.join(out, filename);
  execFileSync("ditto", ["-c", "-k", "--sequesterRsrc", "--keepParent", app, archive]);
  const hash = createHash("sha256");
  for await (const bytes of createReadStream(archive)) hash.update(bytes);
  await writeFile(archive + ".sha256", hash.digest("hex") + "  " + filename + "\n");
  console.log(archive);
} finally {
  await rm(stage, { recursive: true, force: true });
}
