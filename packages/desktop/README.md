# 桌面工作台（示例应用）

基于 `@workbench/core` 构建的 Electron + React 示例工作台，演示如何仅用少量业务代码接入三栏外壳、多市场源插件引擎与自定义扩展点。

## 构成说明

1. **主进程装配（[main.ts](src/main/main.ts)）**：调用 `@workbench/core/main` 的 `createWorkbenchMain`，传入页面路径、业务表迁移、扩展上下文条目回调及 `workspace` IPC 处理器。
2. **渲染进程装配（[main.tsx](src/renderer/main.tsx)）**：注册应用专属 i18n 词条、图标栏导航与全局搜索条目，渲染 `<WorkbenchApp config={...} />`。
3. **示例工作区（[WorkspacePage](src/renderer/features/workspace/WorkspacePage.tsx)）**：内置「工作区概览」与「示例列表」两个子页面，演示 SQLite 数据增删查与扩展点挂载。
