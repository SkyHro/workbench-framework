# Workbench Core

`@workbench/core` 是工作台框架的可复用内核包，封装三栏桌面外壳、导航历史、设置与多语言、通知反馈以及插件注册/沙箱/宿主运行时。

## 导出入口

| 入口 | 用途 |
| --- | --- |
| `@workbench/core/main` | `createWorkbenchMain`、`createWorkbenchWebServer`、`CoreStore`、`PluginRegistry`、`MarketSourceStore`、`SupportStore` |
| `@workbench/core/web` | 独立导出 `createWorkbenchWebServer` 等纯 Node 运行时接口（无 Electron 依赖，适用于纯 Web 服务部署） |
| `@workbench/core/preload` | 独立打包好的 Electron 沙箱 preload 脚本 |
| `@workbench/core/shared` | `registerExtraMessages`、设置键注册表、报错格式化与公共模型类型 |
| `@workbench/core/renderer` | `WorkbenchApp`（自动识别 Electron `preload` 或浏览器 Web HTTP/SSE 适配器）、UI 基础组件与状态 hooks |
| `@workbench/core/style.css` | 统一主题 Token、三栏布局与组件样式 |

## 使用方式

下游应用只需在自身包中保留业务模块（如 [desktop](../desktop/README.md)）：

1. 主进程调用 `createWorkbenchMain({ pagePath, migrations, registerHandlers, ... })`。
2. 渲染进程引入 `@workbench/core/style.css` 并渲染 `<WorkbenchApp config={...} />`。
3. 框架升级时直接升级 `@workbench/core` 版本即可无痛同步底座能力。
