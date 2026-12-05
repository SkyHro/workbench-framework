import { createWorkbenchWebServer } from "@skyhro/workbench-core/web";
import { mkdirSync } from "node:fs";
import * as path from "node:path";
import { createDesktopOptions } from "./app-options";

const dataDir = path.resolve(process.env.WORKBENCH_DATA_DIR || path.join(__dirname, "../../.web-data"));
mkdirSync(dataDir, { recursive: true });
const pkg = require("../../package.json") as { version: string };

createWorkbenchWebServer({
  ...createDesktopOptions(),
  uiDir: path.join(__dirname, "../ui"),
  dbPath: path.join(dataDir, "workbench.sqlite"),
  clientVersion: pkg.version,
  host: process.env.HOST || "127.0.0.1",
  port: Number(process.env.PORT || 4180),
})
  .then(({ url }) => console.log("Web 工作台已启动", url))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
