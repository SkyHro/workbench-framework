# Workbench Core (`@skyhro/workbench-core`)

三栏双端（Electron + Web）工作台外壳与插件运行时（需 Node.js 24+，peer 依赖 `react >= 19`、`react-dom >= 19`）。UI 组件库、样式与状态管理均已内置，无需额外安装或引入。

## 安装

```bash
pnpm add @skyhro/workbench-core
```

## 导出入口

| 入口 | 用途 |
| --- | --- |
| `@skyhro/workbench-core/main` | `createWorkbenchMain`、`createWorkbenchWebServer` 与核心 Store |
| `@skyhro/workbench-core/web` | 纯 Node Web 服务入口（零 Electron 依赖） |
| `@skyhro/workbench-core/preload` | 内置 Electron 沙箱 preload 脚本（由框架自动注入） |
| `@skyhro/workbench-core/shared` | 多语言注册、设置键注册表与公共类型 |
| `@skyhro/workbench-core/renderer` | `WorkbenchApp`、通用页面组件与导航/外观 hooks |
| `@skyhro/workbench-core/style.css` | 统一主题 Token 与完整组件样式（已内置基础 UI 样式） |

## 最小接入示例

```ts
// 1. 主进程（Electron）或纯 Node Web 服务
import { createWorkbenchMain } from "@skyhro/workbench-core/main";
import { createWorkbenchWebServer, type WorkbenchBaseOptions } from "@skyhro/workbench-core/web";

const options: WorkbenchBaseOptions = {
  migrations: (db) => { /* CREATE TABLE / PRAGMA user_version */ },
  registerHandlers: (ctx) => {
    ctx.handleApp("hello", (name: string) => `Hi, ${name}`);
  },
};

// createWorkbenchMain({ ...options, pagePath: "./dist/ui/index.html" });
// createWorkbenchWebServer({ ...options, uiDir: "./dist/ui", port: 4180 });
```

```tsx
// 2. 渲染进程
import "@skyhro/workbench-core/style.css";
import { WorkbenchApp, desk } from "@skyhro/workbench-core/renderer";

export function App() {
  return (
    <WorkbenchApp
      config={{
        defaultPage: "首页",
        navItems: [
          {
            id: "work",
            label: "工作台",
            icon: () => <span>⌘</span>,
            render: () => <button onClick={() => desk.invoke("hello", "world")}>测试</button>,
          },
        ],
      }}
    />
  );
}
```

## 升级

```bash
pnpm update @skyhro/workbench-core
```
