import path from "node:path";
import { createWorkbenchWebServer } from "@skyhro/workbench-core/web";
import { baseOptions } from "./options.js";

const appRoot = path.resolve(import.meta.dirname, "../..");
const port = Number(process.env.PORT ?? 4180);

const server = await createWorkbenchWebServer({
  ...baseOptions,
  uiDir: path.join(appRoot, "dist/ui"),
  port,
});

console.log(`Workbench Web Example 已启动: ${server.url}`);
