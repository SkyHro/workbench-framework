# 工作区与插件边界

`@skyhro/workbench-core` 作为通用内核层承载桌面外壳与插件引擎，桌面业务端和市场服务共用插件契约，第三方插件通过公开 SDK 独立开发、打包和发版。

| 包 | 职责与依赖 |
| --- | --- |
| [core](../packages/core/README.md) | 封装 Electron 窗口生命周期、SQLite `CoreStore`、`PluginRegistry`、`MarketSourceStore`、QuickJS/Host 扩展运行时与 React 三栏外壳。 |
| [desktop](../packages/desktop/AGENTS.md) | 下游示例应用：仅保留 `workspace` 示例业务模块、数据库迁移与打包发行配置，通过 `createWorkbenchMain` 与 `<WorkbenchApp>` 接入内核。 |
| [market](../packages/market/AGENTS.md) | 市场负责作者鉴权、版本发布和下载。服务端按契约校验版本包，静态构建同时分发 SDK 与示例。 |
| [plugin-contract](../packages/plugin-contract/AGENTS.md) | 内核与市场共用清单解析、版本比较和内置目录。扩展清单校验复用 SDK。 |
| [plugin-sdk](../packages/plugin-sdk/README.md) | 面向外部作者提供扩展点类型、清单校验及打包、发布 CLI。 |

## 宿主与作者分工

宿主定义扩展点（`item.detail`、`item.actions`、`workspace.overview`、`workbench.page`）、上下文对象与权限边界。业务端注入条目解析器（`resolveItem` / `listItems`）与导航配置；主进程核对安装/开发挂载状态、启用状态及权限授权，按 `sandbox`（QuickJS Worker）或 `host`（`--permission` 受限 Node 子进程）运行。作者可用 SDK 的 `init` / `check` / `run` / `pack` 闭环开发并通过 `workbench-publish` 发布，或托管自定义市场源供用户添加。
