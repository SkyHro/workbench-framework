import { execFileSync } from "node:child_process";
import { cp, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildSync } from "esbuild";

const pkgRoot = path.resolve(import.meta.dirname, "..");

async function copyCssFiles(srcDir: string, outDir: string) {
  for (const entry of await readdir(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(outDir, entry.name);
    if (entry.isDirectory()) {
      await copyCssFiles(srcPath, dstPath);
    } else if (entry.isFile() && entry.name.endsWith(".css")) {
      await mkdir(path.dirname(dstPath), { recursive: true });
      await cp(srcPath, dstPath);
    }
  }
}

async function build() {
  const tscBin = path.resolve(pkgRoot, "node_modules/.bin/tsc");
  await rm(path.join(pkgRoot, "dist"), { recursive: true, force: true });
  execFileSync(tscBin, ["-p", "tsconfig.cjs.json"], { cwd: pkgRoot, stdio: "inherit" });
  execFileSync(tscBin, ["-p", "tsconfig.esm.json"], { cwd: pkgRoot, stdio: "inherit" });

  // Bundle preload into a single self-contained file so Electron sandbox: true can load it without node_modules.
  buildSync({
    entryPoints: [path.join(pkgRoot, "src/main/preload.ts")],
    outfile: path.join(pkgRoot, "dist/cjs/main/preload.js"),
    bundle: true,
    platform: "node",
    format: "cjs",
    target: "node22",
    external: ["electron"],
  });

  await writeFile(path.join(pkgRoot, "dist/esm/package.json"), JSON.stringify({ type: "module" }) + "\n");
  await copyCssFiles(path.join(pkgRoot, "src/renderer"), path.join(pkgRoot, "dist/esm/renderer"));
}

build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
