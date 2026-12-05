import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { serve } from "@skyhro/workbench-market/server";

test("发布校验凭据与体积，下载保留作者的原始字节", async t => {
  const token = "market-test-token";
  const digest = (bytes: string) => createHash("sha256").update(bytes).digest("hex");
  const { server, url } = await serve(0, undefined, {
    publishers: [{ namespace: "fixture", publisher: "Fixture", tokenSha256: digest(token) }],
  });
  t.after(async () => {
    const closed = once(server, "close");
    server.close();
    await closed;
  });
  const manifest = JSON.parse(await readFile(new URL("../assets/plugins/workbench.sketch-1.1.0.json", import.meta.url), "utf8"));
  const bytes = JSON.stringify({ ...manifest, id: "fixture.sketch", publisher: "Fixture", engines: { workbench: "^0.1.0" } }, null, 2) + "\n";
  const post = (body: string, auth: string) => fetch(url + "publish", {
    method: "POST", headers: { authorization: "Bearer " + auth, "content-type": "application/json" }, body,
  });
  assert.equal((await post(" ".repeat(2 * 1024 * 1024 + 1), "invalid")).status, 401);
  assert.equal((await post("invalid JSON", token)).status, 400);
  assert.equal((await post(" ".repeat(2 * 1024 * 1024 + 1), token)).status, 413);
  const hostPkg = JSON.stringify({
    apiVersion: 2, engines: { workbench: "^0.1.0" }, kind: "extension", trial: false,
    id: "fixture.host", version: "1.0.0", name: "Host", publisher: "Fixture", description: "Host",
    runtime: "host", permissions: [{ kind: "process.exec", scope: "lint" }],
    contributions: [{ id: "c1", slot: "workbench.page", type: "panel", title: "C1" }],
    source: "export async function activate() { return 'ok'; }" + " ".repeat(200_000),
  });
  const hostRes = await post(hostPkg, token);
  assert.equal(hostRes.status, 201);
  const indexRes = await (await fetch(url + "index.json")).json();
  const hostEntry = indexRes.plugins.find((p: any) => p.id === "fixture.host");
  assert.equal(hostEntry.runtime, "host");
  assert.equal(hostEntry.permissions?.[0]?.kind, "process.exec");
  const accepted = await fetch(url + "publish", {
    method: "POST", headers: { authorization: "Bearer " + token }, body: Buffer.from(bytes),
  });
  assert.equal(accepted.status, 201);
  assert.equal((await accepted.json()).sha256, digest(bytes));
  assert.equal(await (await fetch(url + "fixture.sketch-" + manifest.version + ".json")).text(), bytes);
  assert.equal((await fetch(url + "missing-1.0.0.json")).status, 404);
});

test("支持作者自助申请命名空间与凭据，校验重名与可选邀请码", async t => {
  const { server, url } = await serve(0, undefined, { inviteCode: "team-secret", seed: [] });
  t.after(async () => {
    const closed = once(server, "close");
    server.close();
    await closed;
  });

  const denied = await fetch(url + "publishers/apply", {
    method: "POST",
    body: JSON.stringify({ namespace: "alice", publisher: "Alice", inviteCode: "wrong" }),
  });
  assert.equal(denied.status, 403);

  const created = await fetch(url + "publishers/apply", {
    method: "POST",
    body: JSON.stringify({ namespace: "alice", publisher: "Alice", inviteCode: "team-secret" }),
  });
  assert.equal(created.status, 201);
  const cred = (await created.json()) as { namespace: string; publisher: string; token: string };
  assert.equal(cred.namespace, "alice");
  assert.ok(cred.token.length >= 32);

  const duplicate = await fetch(url + "publishers/apply", {
    method: "POST",
    body: JSON.stringify({ namespace: "alice", publisher: "Alice2", inviteCode: "team-secret" }),
  });
  assert.equal(duplicate.status, 409);

  const manifest = JSON.parse(await readFile(new URL("../assets/plugins/workbench.sketch-1.1.0.json", import.meta.url), "utf8"));
  const pubRes = await fetch(url + "publish", {
    method: "POST",
    headers: { authorization: "Bearer " + cred.token },
    body: JSON.stringify({ ...manifest, id: "alice.sketch", publisher: "Alice", engines: { workbench: "^0.1.0" } }),
  });
  assert.equal(pubRes.status, 201);
});
