import { execFileSync } from "node:child_process";
import { rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildSync } from "esbuild";

const pkgRoot = path.resolve(import.meta.dirname, "..");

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

  // Bundle Arco Design + Workbench styles into a single CSS entrypoint so consumers only import @skyhro/workbench-core/style.css.
  buildSync({
    stdin: {
      contents: '@import "@arco-design/web-react/dist/css/arco.css";\n@import "./style.css";\n',
      resolveDir: path.join(pkgRoot, "src/renderer"),
      loader: "css",
    },
    bundle: true,
    nodePaths: [path.join(pkgRoot, "node_modules")],
    outfile: path.join(pkgRoot, "dist/esm/renderer/style.css"),
  });

  await writeFile(path.join(pkgRoot, "dist/esm/package.json"), JSON.stringify({ type: "module" }) + "\n");
}

build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
