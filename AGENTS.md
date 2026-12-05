# 工作区开发指南

本仓库仅维护并发布工作台基础底座（`@skyhro/workbench-core`、`@skyhro/workbench-plugin-contract`、`@skyhro/workbench-plugin-sdk`）与公共市场服务（`@skyhro/workbench-market`），供外部项目通过 npm 包接入与升级。

## 常用命令

| 任务 | 命令 |
| --- | --- |
| 安装依赖 | `pnpm install` |
| 构建底座包与静态市场 | `pnpm run build` |
| 检查类型与文件行数 | `pnpm run typecheck` |
| 运行全部测试 | `pnpm test` |
| 演练 npm 发版（含打包校验） | `pnpm run release:npm:dry` |
| 自增版本并发布到 npm | `pnpm run release:npm -- --bump patch --from-registry` |
| 添加市场发布者凭据 | `pnpm --filter @skyhro/workbench-market run add-publisher -- <namespace> <publisher>` |

`pnpm run build:sources` 重建 SDK、共享契约、`@skyhro/workbench-core` 与示例扩展。

## 按包查阅

| 改动范围 | 使用说明 | 开发约定 |
| --- | --- | --- |
| 三栏外壳、设置、i18n、双端宿主与插件引擎 | [core](packages/core/README.md) | [core/src](packages/core/src/) |
| 市场服务、发布者和分发文件 | [market](packages/market/README.md) | [market/AGENTS](packages/market/AGENTS.md) |
| 插件作者 API、CLI 和示例 | [plugin-sdk](packages/plugin-sdk/README.md) | [plugin-sdk/AGENTS](packages/plugin-sdk/AGENTS.md) |
| 插件清单、目录和版本比较 | [plugin-contract](packages/plugin-contract/README.md) | [plugin-contract/AGENTS](packages/plugin-contract/AGENTS.md) |

## 共同约定

- 手写实现使用 TypeScript、TSX 或 `.mts`。每个手写文件最多 250 个物理行（含注释和空行），由 `scripts/check-file-lines.mts` 强制校验。
- `src/` 放运行时源码和对外 CLI，`scripts/` 放构建或发版脚本，`assets/` 放随包资源，`dist/` 放生成产物。
- 跨包集成测试放在 `tests/integration/`，发版及工具测试放在 `scripts/tests/`。
