import path from "node:path";
import { createWorkbenchMain } from "@skyhro/workbench-core/main";
import { baseOptions } from "./options.js";

const appRoot = path.resolve(import.meta.dirname, "../..");

createWorkbenchMain({
  ...baseOptions,
  pagePath: path.join(appRoot, "dist/ui/index.html"),
});
