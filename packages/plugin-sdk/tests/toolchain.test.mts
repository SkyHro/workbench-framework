import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";

const run = promisify(execFile);
const cli = (name: string) => path.resolve(import.meta.dirname, "../dist", name + ".js");

test("workbench-init 生成可运行的 sandbox TS 项目并经 check/run/pack 闭环通过", async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "wb-init-sandbox-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await run(process.execPath, [cli("init"), dir, "--template", "sandbox", "--id", "team.quality"]);
  const manifest = JSON.parse(await readFile(path.join(dir, "manifest.json"), "utf8"));
  assert.equal(manifest.id, "team.quality");
  await run(process.execPath, [cli("check"), path.join(dir, "manifest.json"), path.join(dir, "src/activate.ts")]);
  const runRes = await run(process.execPath, [cli("run"), path.join(dir, "manifest.json"), path.join(dir, "src/activate.ts")]);
  assert.match(runRes.stdout, /structured|blocks/);
  await run(process.execPath, [cli("pack"), path.join(dir, "manifest.json"), path.join(dir, "src/activate.ts"), path.join(dir, "out.json")]);
  const packed = JSON.parse(await readFile(path.join(dir, "out.json"), "utf8"));
  assert.equal(packed.id, "team.quality");
});

test("workbench-pack 自动打包带本地模块导入的 ESM TS，并兼容旧式全局 activate", async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "wb-pack-esm-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(path.join(dir, "manifest.json"), JSON.stringify({
    apiVersion: 2, kind: "extension", trial: false, id: "team.esm", version: "1.0.0",
    name: "ESM", publisher: "Team", description: "ESM test",
    contributions: [{ id: "c1", slot: "item.detail", type: "panel", title: "C1" }],
  }));
  await writeFile(path.join(dir, "helper.ts"), "export const tag = (s: string) => '[ok] ' + s;");
  await writeFile(path.join(dir, "entry.ts"), "import { tag } from './helper'; export function activate(ctx: any) { return tag(ctx.item.name); }");
  await run(process.execPath, [cli("pack"), "manifest.json", "entry.ts", "out.json"], { cwd: dir });
  const runRes = await run(process.execPath, [cli("run"), "out.json"], { cwd: dir });
  assert.match(runRes.stdout, /\[ok\]/);
});

test("workbench-run 透出真实 QuickJS 错误堆栈，并支持 host 模式 --permission 验证", async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "wb-run-err-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(path.join(dir, "bad.json"), JSON.stringify({
    apiVersion: 2, kind: "extension", trial: false, id: "team.bad", version: "1.0.0",
    name: "Bad", publisher: "Team", description: "Err",
    contributions: [{ id: "c1", slot: "item.detail", type: "panel", title: "C1" }],
  }));
  await writeFile(path.join(dir, "bad.ts"), "export function activate() { throw new Error('boom-detail-msg'); }");
  await assert.rejects(
    run(process.execPath, [cli("run"), "bad.json", "bad.ts"], { cwd: dir }),
    err => String((err as any).stderr || err).includes("boom-detail-msg"),
  );

  await writeFile(path.join(dir, "host.json"), JSON.stringify({
    apiVersion: 2, kind: "extension", trial: false, id: "team.host", version: "1.0.0",
    name: "Host", publisher: "Team", description: "Host", runtime: "host",
    permissions: [{ kind: "workbench.write", reason: "写入存储" }],
    contributions: [{ id: "c1", slot: "item.detail", type: "panel", title: "C1" }],
  }));
  await writeFile(path.join(dir, "host.ts"), [
    "import fs from 'node:fs';",
    "export async function activate(ctx: any, api: any) {",
    "  try { fs.readFileSync('/etc/hosts'); return 'UNEXPECTED_FS'; } catch (e: any) {",
    "    await api.storage.set('last', ctx.item.name);",
    "    return { kind: 'structured', blocks: [{ kind: 'badge', text: e.code, tone: 'ok' }] };",
    "  }",
    "}",
  ].join("\n"));
  const hostRes = await run(process.execPath, [cli("run"), "host.json", "host.ts"], { cwd: dir });
  assert.match(hostRes.stdout, /ERR_ACCESS_DENIED/);
});

test("workbench-init --template locale 生成多语种语言包并经 check/pack 闭环通过", async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "wb-init-locale-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await run(process.execPath, [cli("init"), dir, "--template", "locale", "--id", "team.locales"]);
  const manifest = JSON.parse(await readFile(path.join(dir, "manifest.json"), "utf8"));
  assert.equal(manifest.kind, "i18n.locale");
  assert.equal(manifest.apiVersion, 4);
  assert.ok(Array.isArray(manifest.locales) && manifest.locales.length >= 1);
  const checkRes = await run(process.execPath, [cli("check"), path.join(dir, "manifest.json")]);
  assert.match(checkRes.stdout, /校验通过 i18n\.locale team\.locales/);
  await run(process.execPath, [cli("pack"), path.join(dir, "manifest.json"), path.join(dir, "out.json")]);
  const packed = JSON.parse(await readFile(path.join(dir, "out.json"), "utf8"));
  assert.equal(packed.kind, "i18n.locale");

  await writeFile(path.join(dir, "bad.json"), JSON.stringify({ ...manifest, selected: "fr-FR" }));
  await assert.rejects(run(process.execPath, [cli("check"), path.join(dir, "bad.json")]));
});
