# 桌面工作台（示例应用）

基于 `@skyhro/workbench-core` 构建的 Electron + React 示例工作台，演示如何仅用少量业务代码接入三栏外壳、多市场源插件引擎与自定义扩展点。

## 构成说明

1. **双端入口**：[main.ts](src/main/main.ts) 通过 `createWorkbenchMain` 启动 Electron 桌面窗口；[web.ts](src/main/web.ts) 通过 `createWorkbenchWebServer` 启动纯 Node HTTP + SSE 服务（`pnpm run start:web`），共用同一套 [app-options.ts](src/main/app-options.ts) 与 SQLite 数据层。
2. **渲染进程装配（[main.tsx](src/renderer/main.tsx)）**：注册应用专属 i18n 词条、图标栏导航与全局搜索条目，渲染 `<WorkbenchApp config={...} />`。
3. **示例工作区（[WorkspacePage](src/renderer/features/workspace/WorkspacePage.tsx)）**：内置「工作区概览」与「示例列表」两个子页面，演示 SQLite 数据增删查与扩展点挂载。
