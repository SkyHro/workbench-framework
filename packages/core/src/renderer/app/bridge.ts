import type { CoreWorkbench } from "../../main/model";

declare global {
  interface Window {
    desk: CoreWorkbench;
  }
}

export const desk = window.desk;
