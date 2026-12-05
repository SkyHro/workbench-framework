import type { CoreWorkbench } from "../../main/model";
import { createWebBridge } from "./web-bridge";

declare global {
  interface Window {
    desk: CoreWorkbench;
  }
}

if (typeof window !== "undefined" && !window.desk) {
  window.desk = createWebBridge();
}

export const desk = (typeof window !== "undefined" ? window.desk : undefined) as CoreWorkbench;
