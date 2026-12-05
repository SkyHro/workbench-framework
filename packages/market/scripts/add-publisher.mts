import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

interface Publisher {
  namespace: string;
  publisher: string;
  tokenSha256: string;
}

const [, , namespaceArg, publisherArg, fileArg] = process.argv;
const namespace = (namespaceArg || "").trim();
const publisher = (publisherArg || "").trim();

if (!namespace || !publisher) {
  console.error("用法: pnpm --filter @skyhro/workbench-market run add-publisher -- <namespace> <publisher> [publishers.json]");
  process.exit(1);
}
if (!/^[a-z][a-z0-9-]*$/.test(namespace) || namespace === "workbench") {
  console.error("namespace 须匹配 ^[a-z][a-z0-9-]*$ 且不能使用保留字 workbench");
  process.exit(1);
}

const targetFile = path.resolve(
  fileArg || process.env.WORKBENCH_PUBLISHERS_FILE || path.join(import.meta.dirname, "../publishers.json"),
);
const list: Publisher[] = existsSync(targetFile) ? JSON.parse(readFileSync(targetFile, "utf8")) : [];
if (list.some((item) => item.namespace === namespace)) {
  console.error(`命名空间 ${namespace} 已存在于 ${targetFile}`);
  process.exit(1);
}

const token = randomBytes(32).toString("hex");
const tokenSha256 = createHash("sha256").update(token).digest("hex");
list.push({ namespace, publisher, tokenSha256 });

mkdirSync(path.dirname(targetFile), { recursive: true });
writeFileSync(targetFile, JSON.stringify(list, null, 2) + "\n", "utf8");

console.log(`已写入发布者到 ${targetFile}`);
console.log(`namespace : ${namespace}`);
console.log(`publisher : ${publisher}`);
console.log(`token     : ${token}`);
console.log("\n发布插件示例:");
console.log(`WORKBENCH_PUBLISH_TOKEN=${token} npx workbench-publish ./dist/${namespace}.demo-1.0.0.json https://your-market-host`);
