import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const limit = 250;
const sourceExtensions = new Set((
  ".ts .tsx .mts .cts .js .jsx .cjs .mjs .css .scss .less .html .htm .vue .svelte " +
  ".json .jsonc .yaml .yml .toml .sql .py .sh .bash .zsh .ps1 .cmd .bat .rs .go " +
  ".c .h .cpp .hpp .swift .m .mm .java .kt .rb .graphql .proto"
).split(" "));
const sourceNames = new Set(["Dockerfile", "Makefile", "CMakeLists.txt"]);
const generatedRoots = new Set(["dist", "release", "plugin-dist", ".pipeline", "graphify-out"]);

async function checkDirectory(directory: string, failures: string[]): Promise<number> {
  let count = 0;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    const relative = path.relative(rootDir, file).split(path.sep).join("/");
    if (entry.isDirectory()) {
      if (relative.startsWith("packages/") && entry.name === "dist") continue;
      if (relative === "packages/desktop/release") continue;
      if (entry.name === ".git" || entry.name === "node_modules") continue;
      if (directory === rootDir && generatedRoots.has(entry.name)) continue;
      count += await checkDirectory(file, failures);
    } else if (entry.isFile() && entry.name !== "pnpm-lock.yaml" &&
        (sourceExtensions.has(path.extname(entry.name)) || sourceNames.has(entry.name))) {
      if (/\.(?:[cm]?js|jsx)$/i.test(entry.name)) failures.push(relative + " 为手写 JavaScript，请使用 TypeScript。");
      const source = await readFile(file, "utf8");
      const lines = source ? source.split(/\r\n|\r|\n/).length - Number(/[\r\n]$/.test(source)) : 0;
      count++;
      if (lines > limit) failures.push(relative + " 有 " + lines + " 行，超过 " + limit + " 行，请按职责拆分。");
    }
  }
  return count;
}

const failures: string[] = [];
const count = await checkDirectory(rootDir, failures);
if (failures.length) {
  for (const failure of failures.sort()) console.error(failure);
  process.exitCode = 1;
} else {
  console.log(`已检查 ${count} 个代码及配置文件，每个文件均在 ${limit} 行以内。`);
}
