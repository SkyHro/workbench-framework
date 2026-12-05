import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { buildSync } from "esbuild";

const appRoot = path.resolve(import.meta.dirname, "..");
const outDir = path.join(appRoot, "dist/ui");

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
await cp(path.join(appRoot, "src/renderer/index.html"), path.join(outDir, "index.html"));

buildSync({
  entryPoints: [path.join(appRoot, "src/renderer/main.tsx")],
  bundle: true,
  format: "esm",
  jsx: "automatic",
  outfile: path.join(outDir, "main.js"),
  define: { "process.env.NODE_ENV": '"production"' },
});
