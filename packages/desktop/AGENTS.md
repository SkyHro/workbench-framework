# 桌面端开发

## 改动入口

| 范围 | 入口与约定 |
| --- | --- |
| 共享边界 | [shared](src/shared/) 存放主进程与渲染进程共用的类型、i18n 词典、设置注册表（`workbench-settings.ts`）与反馈工具；`src/renderer` 不直接导入 `src/main` 运行时模块。 |
| 界面外壳 | [app](src/renderer/app/) 负责三栏外壳、`SettingsModal`、`SecondarySidebar`、`navigation-history.ts` 历史栈、`QuickSearchModal` 与 `i18next` 国际化桥接。 |
| 业务扩展 | 在 [features](src/renderer/features/) 下添加新的功能模块并维护 Zustand 状态；参考 [workspace](src/renderer/features/workspace/) 接入页面与插件槽位。 |
| 主进程与数据 | [model.ts](src/main/model.ts) 定义渲染进程 IPC 接口，[migrations.ts](src/main/migrations.ts) 管理基于 `PRAGMA user_version` 的 SQLite 迁移。新增 IPC 须同步更新 `preload.ts` 与 `src/main/ipc/`。 |
| 插件运行时 | [extensions](src/main/extensions/) 按启用版本或开发挂载解析贡献，支持 QuickJS `sandbox` 与 `--permission` 受限 `host` 子进程；权限、配置与私有存储保存在 SQLite。 |

## 验证与发行

- `pnpm test`：构建主进程并运行单元测试。
- `pnpm run verify:release`：验证市场目录加载与插件兼容性。
- `pnpm run package:mac` / `pnpm run package:win`：分别打包 macOS 与 Windows 发行压缩包至 `release/`。
