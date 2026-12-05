# Workbench Framework

通用的 Electron + React + Arco Design 三栏桌面应用与插件平台框架。

## 核心特性

- **三栏桌面外壳**：固定图标导航栏、可折叠二级侧栏、支持全局/按页面隔离的后退与前进历史栈（10–200 条可配置）、快速搜索跳转（`Cmd/Ctrl + K`）、设置导入导出。
- **插件运行引擎**：
  - `extension`（API 2）：支持 QuickJS `sandbox` 沙箱与 `--permission` 受限 Node `host` 子进程，提供声明式 `StructuredView`（8 类白名单积木）、配置面板、私有 KV 存储和权限授权。
  - `appearance.theme`（API 1）：浅色/深色语义配色包与对比度校验。
  - `appearance.style`（API 3）：界面风格预设（`clean` / `compact` / `sketch`）与白名单 Token。
  - `i18n.locale`（API 4）：纯 JSON 多语言包，支持免安装试用、即时切换及内置简体中文兜底。
- **独立插件市场与 SDK**：提供 Fastify 市场服务、作者凭据发布校验及 `@workbench/plugin-sdk` 脚手架 CLI（`init` / `check` / `run` / `pack` / `publish`）。
- **通知与错误反馈**：自动捕获主/渲染进程异常并支持生成或提交 GitHub Issue。

## 快速开始

使用 Node.js 24 与 pnpm：

```bash
pnpm install
pnpm start        # 自动构建前置包、启动本地市场并打开桌面端
pnpm run typecheck
pnpm test
```

## 包结构

| 包 | 说明 |
| --- | --- |
| [desktop](packages/desktop/README.md) | Electron 宿主与 React 工作台界面 |
| [market](packages/market/README.md) | 本地与自建 Fastify 插件市场服务 |
| [plugin-contract](packages/plugin-contract/README.md) | 桌面端与市场共用的清单解析、版本比较与目录契约 |
| [plugin-sdk](packages/plugin-sdk/README.md) | 面向外部插件作者的扩展点类型与开发 CLI |

详细跨包边界见 [架构说明](docs/architecture.md)。
