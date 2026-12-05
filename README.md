# Workbench Framework

通用的 Electron（macOS / Windows / Linux）与 Web 双模三栏工作台及插件平台框架。

## 核心特性

- **双端运行（桌面跨端 + Web）**：一套业务代码与插件生态同时运行于 Electron 桌面端（`pnpm start`）与浏览器 Web 模式（`pnpm run start:web`，内置 Node HTTP/SSE 服务及浏览器文件/外链适配）。

- **版本化内核（`@skyhro/workbench-core`）**：将三栏导航外壳、前进/后退历史栈（10–200 条可配置）、快速搜索（`Cmd/Ctrl + K`）、设置导入导出、通知中心以及插件运行时抽离为独立核心包，业务应用仅需配置 `WorkbenchApp` 与 `createWorkbenchMain` 即可无痛升级。
- **插件运行引擎与多市场源**：
  - `extension`（API 2）：支持 QuickJS `sandbox` 沙箱与 `--permission` 受限 Node `host` 子进程，提供声明式 `StructuredView`（8 类白名单积木）、配置面板、私有 KV 存储和权限授权。
  - `appearance.theme`（API 1）：浅色/深色语义配色包与对比度校验。
  - `appearance.style`（API 3）：界面风格预设（`clean` / `compact` / `sketch`）与白名单 Token。
  - `i18n.locale`（API 4）：纯 JSON 多语言包，支持免安装试用、即时切换及内置简体中文兜底。
  - **多市场源管理**：应用内支持新增、启停与移除多个插件市场源（HTTPS 或本机 HTTP），并按来源摘要校验下载。
- **独立插件市场与 SDK**：提供 Fastify 市场服务、作者凭据生成 CLI（`add-publisher`）、GitHub Pages 静态部署流水线及 `@skyhro/workbench-plugin-sdk` 脚手架 CLI（`init` / `check` / `run` / `pack` / `publish`）。
- **通知与错误反馈**：自动捕获主/渲染进程异常并支持生成或提交 GitHub Issue。

## 快速开始

使用 Node.js 24 与 pnpm：

```bash
pnpm install
pnpm start          # 自动构建核心包、启动本地市场并打开 Electron 桌面端
pnpm run start:web  # 启动本地市场与 Web 服务（默认 http://127.0.0.1:4180/）
pnpm run typecheck
pnpm test
```

## 包结构

| 包 | 说明 |
| --- | --- |
| [core](packages/core/README.md) | `@skyhro/workbench-core` 可复用桌面外壳、插件运行时、多市场源与公共组件 |
| [desktop](packages/desktop/README.md) | 基于 `@skyhro/workbench-core` 的示例桌面应用与发行配置 |
| [market](packages/market/README.md) | 本地与自建 Fastify 插件市场服务及静态构建 |
| [plugin-contract](packages/plugin-contract/README.md) | 共用的清单解析、版本比较与内置目录契约 |
| [plugin-sdk](packages/plugin-sdk/README.md) | 面向外部插件作者的扩展点类型与开发 CLI |

详细跨包边界见 [架构说明](docs/architecture.md)。
