import metadata from "../../plugin-sdk/examples/workspace-overview/manifest.json" with { type: "json" };
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import catalog from "@skyhro/workbench-plugin-contract/catalog.json" with { type: "json" };

(async () => {
  const out = path.join(import.meta.dirname, "../dist");
  await fs.mkdir(out, { recursive: true });
  await fs.copyFile(path.join(import.meta.dirname, "../assets/announcements.json"), path.join(out, "announcements.json"));
  const sdk = path.resolve(import.meta.dirname, "../../plugin-sdk");
  const example = path.join(sdk, "examples", "workspace-overview");

  execFileSync(
    process.execPath,
    [
      path.join(sdk, "dist/pack.js"),
      path.join(example, "manifest.json"),
      path.join(example, "dist/activate.js"),
      path.join(out, metadata.id + "-" + metadata.version + ".json"),
    ],
    { stdio: "inherit" },
  );
  const packArgs = ["pack", "--pack-destination", out];
  if (process.env.npm_execpath && /\.[cm]?js$/i.test(process.env.npm_execpath)) {
    execFileSync(process.execPath, [process.env.npm_execpath, ...packArgs], { cwd: sdk, stdio: "inherit" });
  } else {
    execFileSync("pnpm", packArgs, { cwd: sdk, stdio: "inherit", shell: process.platform === "win32" });
  }
  const sample = await fs.readFile(path.join(out, metadata.id + "-" + metadata.version + ".json"));
  const plugins = [...catalog, { ...metadata, sha256: createHash("sha256").update(sample).digest("hex") }];
  for (const p of catalog) {
    const file = p.id + "-" + p.version + ".json";
    const payload = await fs.readFile(path.join(import.meta.dirname, "../assets/plugins", file));
    if (createHash("sha256").update(payload).digest("hex") !== p.sha256) {
      throw new Error(file + " 与目录摘要不一致");
    }
    await fs.writeFile(path.join(out, file), payload);
    console.log(file);
  }
  await fs.writeFile(path.join(out, "index.json"), JSON.stringify({ schemaVersion: 1, plugins }));
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
