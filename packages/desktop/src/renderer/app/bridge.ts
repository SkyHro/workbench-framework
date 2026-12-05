import type { Workbench } from "../../main/model";
declare global {
  interface Window {
    desk: Workbench;
  }
}
export const desk = window.desk;
