export { createWorkbenchWebServer, type WorkbenchWebInstance, type WorkbenchWebOptions } from "./create-web";
export type { WorkbenchBaseOptions, WorkbenchHostContext } from "./core-setup";
export { CoreStore, type CoreStoreOptions } from "./store";
export { PluginRegistry, type Header, type Listing, type LocalePack, type Manifest, type Palette, type PluginAction, type Theme } from "./plugins";
export { MarketSourceStore, type ActiveMarketOrigin, type MarketSourceDefaults } from "./plugins/sources";
export { SupportStore } from "./support/store";
export { tMain, getMainLocale, syncMainInstalledLocale, setMainPreviewLocale } from "./i18n";
export type { CoreWorkbench, SupportRefreshResult } from "./model";
