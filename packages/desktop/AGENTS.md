# 桌面端开发

`@skyhro/workbench-desktop` 是 `@skyhro/workbench-core` 的业务装配端，核心外壳、设置、i18n、通知中心与插件运行时均在 `packages/core` 中维护。

## 改动入口

| 范围 | 入口与约定 |
| --- | --- |
| 内核升级 | 修改或新增跨应用通用能力（导航、设置、市场源管理、插件运行时）时，前往 [packages/core](../core/README.md)。 |
| 业务共享 | [src/shared](src/shared/) 存放业务实体类型（`model.ts`）与业务词典（`messages.ts`）。 |
| 业务主进程 | [workspace-store.ts](src/main/workspace-store.ts) 与 [workspace-handlers.ts](src/main/workspace-handlers.ts) 通过 `ctx.handleApp` / `ctx.notifyApp` 注册 `app:` 命名空间 IPC，[migrations.ts](src/main/migrations.ts) 管理业务表迁移。 |
| 业务界面 | 在 [src/renderer/features](src/renderer/features/) 下添加功能模块，通过 `@skyhro/workbench-core/renderer` 的 `desk.invoke` / `desk.subscribe` 与主进程通信，并在 [main.tsx](src/renderer/main.tsx) 注册导航与搜索入口。 |

## 验证与发行

- `pnpm test`：构建并运行工作区与桌面业务测试。
- `pnpm run verify:release`：验证市场目录加载与插件兼容性。
- `pnpm run package:mac` / `pnpm run package:win`：分别打包 macOS 与 Windows 发行压缩包至 `release/`。
