# 工作区开发指南

使用 Node.js 24 和 pnpm，在仓库根目录执行 pnpm 命令。各包共用根锁文件，依赖声明在使用它的包中。

## 常用命令

| 任务 | 命令 |
| --- | --- |
| 安装依赖 | `pnpm install` |
| 启动工作台（含本地市场） | `pnpm start` |
| 启动 Web 版工作台（含本地市场） | `pnpm run start:web` |
| 构建桌面与 Web 产物 | `pnpm run build` |
| 检查类型与文件行数 | `pnpm run typecheck` |
| 运行全部测试 | `pnpm test` |
| 添加市场发布者凭据 | `pnpm --filter @skyhro/workbench-market run add-publisher -- <namespace> <publisher>` |

`pnpm run build:sources` 重建 SDK、共享契约、`@skyhro/workbench-core` 与示例扩展。单包任务在包目录运行，或在根目录用 `pnpm --filter <包名> <命令>` 调用。

## 按包查阅

| 改动范围 | 使用说明 | 开发约定 |
| --- | --- | --- |
| 可复用外壳、设置、i18n 与插件引擎 | [core](packages/core/README.md) | [core/src](packages/core/src/) |
| 示例桌面业务页、窗口组装与发行 | [desktop](packages/desktop/README.md) | [desktop/AGENTS](packages/desktop/AGENTS.md) |
| 市场服务、发布者和分发文件 | [market](packages/market/README.md) | [market/AGENTS](packages/market/AGENTS.md) |
| 插件作者 API、CLI 和示例 | [plugin-sdk](packages/plugin-sdk/README.md) | [plugin-sdk/AGENTS](packages/plugin-sdk/AGENTS.md) |
| 插件清单、目录和版本比较 | [plugin-contract](packages/plugin-contract/README.md) | [plugin-contract/AGENTS](packages/plugin-contract/AGENTS.md) |

## 共同约定

- README 写功能和使用方法。开发入口、命令和验证要求写在所属包的 AGENTS。跨包依赖关系见[架构说明](docs/architecture.md)。
- 手写实现使用 TypeScript、TSX 或 `.mts`。每个手写文件最多 250 个物理行，含注释和空行，超限按职责拆分。
- `src/` 放运行时源码和对外 CLI，`scripts/` 放开发脚本，`assets/` 放随包维护的资源，`dist/` 放生成文件。
- 单包测试随包维护。跨包联调在 `tests/integration/`，仓库工具测试在 `scripts/tests/`。
