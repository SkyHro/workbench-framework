# 工作区与插件边界

本仓库提供可独立安装的公共 npm 基础包，供外部桌面/Web 业务应用接入，并与插件市场共用统一契约：

| 包 | 职责与依赖 |
| --- | --- |
| [core](../packages/core/README.md) | 对外发布 `@skyhro/workbench-core`：封装 Electron `createWorkbenchMain`、纯 Node `createWorkbenchWebServer`、`CoreStore`、`PluginRegistry`、`MarketSourceStore`、QuickJS/Host 扩展运行时与 React 三栏外壳。 |
| [plugin-contract](../packages/plugin-contract/README.md) | 对外发布 `@skyhro/workbench-plugin-contract`：内核与市场共用的 4 类插件清单解析、版本比较与内置目录；扩展清单校验复用 SDK。 |
| [plugin-sdk](../packages/plugin-sdk/README.md) | 对外发布 `@skyhro/workbench-plugin-sdk`：面向外部插件作者提供扩展点类型、清单校验及 `init/check/run/pack/publish` CLI。 |
| [market](../packages/market/README.md) | 市场服务端负责作者鉴权、版本发布和按版本包下载，同时支持构建纯静态目录供 GitHub Pages 或自建站点托管。 |

## 宿主与作者分工

`@skyhro/workbench-core` 定义通用扩展点（`item.detail`、`item.actions`、`workspace.overview`、`workbench.page`）、上下文对象与权限边界。下游业务应用通过配置注入条目解析器（`resolveItem` / `listItems`）、导航项与业务 IPC；核心运行时核对启用状态、兼容范围（`engines.workbench`）与权限授权，在 `sandbox`（QuickJS Worker）或 `host`（`--permission` 受限 Node 子进程）执行扩展代码。
