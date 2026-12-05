# Workbench Core (`@skyhro/workbench-core`)

三栏双端（Electron + Web）工作台外壳与插件运行时（Node.js 24+，peer 依赖 `react >= 19`、`react-dom >= 19`）。UI 组件、样式与状态管理均已内置，无需额外安装或引入。

## 安装与升级

```bash
pnpm add @skyhro/workbench-core
pnpm update @skyhro/workbench-core
```

## 导出入口

| 入口 | 用途 |
| --- | --- |
| `@skyhro/workbench-core/main` | `createWorkbenchMain`、`createWorkbenchWebServer` 与核心 Store |
| `@skyhro/workbench-core/web` | 纯 Node Web 服务入口（零 Electron 依赖） |
| `@skyhro/workbench-core/preload` | 内置 Electron 沙箱 preload 脚本（由框架自动注入） |
| `@skyhro/workbench-core/shared` | 多语言注册、设置键注册表与公共类型 |
| `@skyhro/workbench-core/renderer` | `WorkbenchApp`、`PageHeader`、`ActionButton`、`desk` 与状态 hooks |
| `@skyhro/workbench-core/style.css` | 统一主题 Token 与完整组件样式 |

## 可运行示例

完整可运行的双端接入工程见 **[examples/workbench-app](../../examples/workbench-app)**（含 `src/host/options.ts`、`src/host/web.ts`、`src/host/main.ts` 与 `src/renderer/main.tsx`）：

```bash
pnpm --filter workbench-app-example start:web       # Web 模式（http://127.0.0.1:4180）
pnpm --filter workbench-app-example start:desktop   # Electron 桌面模式
```
