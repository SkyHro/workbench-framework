import { contextBridge, ipcRenderer } from "electron";
import type { Workbench } from "./model";

function subscribe<T = void>(channel: string, listener: (payload: T) => void) {
  const update = (_event: Electron.IpcRendererEvent, payload: T) => listener(payload);
  ipcRenderer.on(channel, update);
  return () => { ipcRenderer.off(channel, update); };
}

const api: Workbench = {
  supportState: () => ipcRenderer.invoke("desk:supportState"),
  supportRefresh: () => ipcRenderer.invoke("desk:supportRefresh"),
  supportRead: ids => ipcRenderer.invoke("desk:supportRead", ids),
  supportCapture: (type, stack, eventKey) => ipcRenderer.invoke("desk:supportCapture", type, stack, eventKey),
  supportSeen: ids => ipcRenderer.invoke("desk:supportSeen", ids),
  supportNote: (id, note) => ipcRenderer.invoke("desk:supportNote", id, note),
  supportNew: () => ipcRenderer.invoke("desk:supportNew"),
  supportIssue: (id, mode, note) => ipcRenderer.invoke("desk:supportIssue", id, mode, note),
  onSupportChanged: listener => subscribe("desk:supportChanged", () => listener()),
  onWorkspaceChanged: listener => subscribe("desk:workspaceChanged", () => listener()),
  items: () => ipcRenderer.invoke("desk:items"),
  createItem: input => ipcRenderer.invoke("desk:createItem", input),
  deleteItem: id => ipcRenderer.invoke("desk:deleteItem", id),
  refreshWorkspace: () => ipcRenderer.invoke("desk:refreshWorkspace"),
  refreshMarket: () => ipcRenderer.invoke("desk:refreshMarket"),
  plugins: () => ipcRenderer.invoke("desk:plugins"),
  previewPlugin: id => ipcRenderer.invoke("desk:previewPlugin", id),
  changePlugin: (id, action, variant) => ipcRenderer.invoke("desk:changePlugin", id, action, variant),
  importPluginURL: url => ipcRenderer.invoke("desk:importPluginURL", url),
  importPlugin: () => ipcRenderer.invoke("desk:importPlugin"),
  mountDevPlugin: dir => ipcRenderer.invoke("desk:mountDevPlugin", dir),
  reloadDevPlugin: id => ipcRenderer.invoke("desk:reloadDevPlugin", id),
  unmountDevPlugin: id => ipcRenderer.invoke("desk:unmountDevPlugin", id),
  grantPluginPermissions: (id, kinds) => ipcRenderer.invoke("desk:grantPluginPermissions", id, kinds),
  revokePluginPermission: (id, kind) => ipcRenderer.invoke("desk:revokePluginPermission", id, kind),
  savePluginSettings: (id, values) => ipcRenderer.invoke("desk:savePluginSettings", id, values),
  runExtension: (...args) => ipcRenderer.invoke("desk:runExtension", ...args),
  extensionPanel: (...args) => ipcRenderer.invoke("desk:extensionPanel", ...args),
  extensionExport: (...args) => ipcRenderer.invoke("desk:extensionExport", ...args),
  openExternalUrl: url => ipcRenderer.invoke("desk:openExternalUrl", url),
  exportWorkbenchSettings: content => ipcRenderer.invoke("desk:exportWorkbenchSettings", content),
  importWorkbenchSettings: () => ipcRenderer.invoke("desk:importWorkbenchSettings"),
};

contextBridge.exposeInMainWorld("desk", api);
