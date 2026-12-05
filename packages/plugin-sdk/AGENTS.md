# 插件 SDK 开发

- [src/types.ts](src/types.ts)、[src/guards.ts](src/guards.ts)、[src/view.ts](src/view.ts) 与 [src/index.ts](src/index.ts) 定义作者类型、4 个 `Slot`（`item.detail`、`item.actions`、`workspace.overview`、`workbench.page`）、8 类 `StructuredView` 积木、`Permission`、`SettingField`、清单校验与版本范围。[src/node.ts](src/node.ts) 导出仅限 Node 使用的 `esbuild` 打包与沙箱/宿主运行器。变更公开接口时同步[作者指南](docs/plugin-authoring.md)及[examples](examples/)。
- [init.ts](src/init.ts)、[check.ts](src/check.ts)、[run.ts](src/run.ts)、[pack.ts](src/pack.ts) 与 [publish.ts](src/publish.ts) 是对外的 Commander CLI 命令。`workbench-pack` 使用 `esbuild` 自动处理 ESM/TS 与依赖内联，单包上限为 2 MiB。
- 在本包执行 `pnpm test` 验证契约与 CLI 闭环，执行 `pnpm run build:examples` 编译示例。改分发入口时，从仓库根运行 `pnpm --filter @skyhro/workbench-market build`。
