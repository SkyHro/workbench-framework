import { packager } from "@electron/packager";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stageDesktopApp } from "./stage.mts";

const arch = process.env.WORKBENCH_WIN_ARCH === "arm64" ? "arm64" : "x64";
const root = fileURLToPath(new URL("../../../", import.meta.url));
const manifest = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
const stage = await mkdtemp(path.join(os.tmpdir(), "workbench-win-"));
const out = path.resolve(import.meta.dirname, "../release");

try {
  await stageDesktopApp(root, stage, manifest);
  const [folder] = await packager({
    dir: stage, out, name: "Workbench", appBundleId: "com.workbench.desktop",
    platform: "win32", arch, electronVersion: manifest.devDependencies.electron,
    electronZipDir: process.env.ELECTRON_ZIP_DIR, prune: false, asar: false, overwrite: true,
  });
  await mkdir(out, { recursive: true });
  const filename = `workbench-${manifest.version}-win32-${arch}.zip`;
  const archive = path.join(out, filename);
  if (process.platform === "win32") {
    execFileSync("powershell", ["-NoProfile", "-Command", `Compress-Archive -Path '${folder}\\*' -DestinationPath '${archive}' -Force`], { stdio: "inherit" });
  } else {
    execFileSync("zip", ["-qry", archive, path.basename(folder)], { cwd: out, stdio: "inherit" });
  }
  const hash = createHash("sha256");
  for await (const bytes of createReadStream(archive)) hash.update(bytes);
  await writeFile(archive + ".sha256", hash.digest("hex") + "  " + filename + "\n");
  console.log(archive);
} finally {
  await rm(stage, { recursive: true, force: true });
}
