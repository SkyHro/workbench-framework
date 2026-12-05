import { createWorkbenchMain } from "@skyhro/workbench-core/main";
import * as path from "node:path";
import { createDesktopOptions } from "./app-options";

createWorkbenchMain({
  ...createDesktopOptions(),
  pagePath: path.join(__dirname, "../ui/index.html"),
  iconPath: path.join(__dirname, "../ui/workbench.png"),
});
