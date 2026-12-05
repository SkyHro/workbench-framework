import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

test("行数检查覆盖新文件与样式，接受 250 行，拒绝 251 行", async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "workbench-lines-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const script = path.join(root, "scripts", "check-file-lines.mts");
  await fs.mkdir(path.dirname(script));
  await fs.copyFile(path.join(import.meta.dirname, "../check-file-lines.mts"), script);
  const check = () => spawnSync(process.execPath, [script], { encoding: "utf8" });
  const allowed = Array(250).fill("//");
  await fs.writeFile(path.join(root, "sample.ts"), allowed.join("\r\n"));
  await fs.mkdir(path.join(root, "dist"));
  await fs.writeFile(path.join(root, "dist", "bundle.js"), "\n".repeat(251));
  assert.equal(check().status, 0);
  for (const file of ["market/helper.cjs", "tests/fixture.mjs", "scripts/check.js"]) {
    await fs.mkdir(path.dirname(path.join(root, file)), {recursive: true});
    await fs.writeFile(path.join(root, file), "");
    const result = check();
    assert.equal(result.status, 1);
    assert.ok(result.stderr.includes(file));
    await fs.unlink(path.join(root, file));
  }
  await fs.writeFile(path.join(root, "sample.css"), "\n".repeat(251));
  await fs.writeFile(path.join(root, "sample.ts"), [...allowed, "//"].join("\r\n"));
  const result = check();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /sample\.ts 有 251 行/);
  assert.match(result.stderr, /sample\.css 有 251 行/);
});
