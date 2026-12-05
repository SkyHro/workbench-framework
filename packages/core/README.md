# Workbench Core (`@skyhro/workbench-core`)

`@skyhro/workbench-core` 是工作台框架的可复用内核包，封装三栏双端（Electron + Web）外壳、导航历史、设置与多语言、通知反馈以及插件注册/多市场源/沙箱运行时。

## 导出入口

| 入口 | 用途 |
| --- | --- |
| `@skyhro/workbench-core/main` | `createWorkbenchMain`、`createWorkbenchWebServer`、`CoreStore`、`PluginRegistry`、`MarketSourceStore`、`SupportStore` |
| `@skyhro/workbench-core/web` | 独立导出 `createWorkbenchWebServer` 等纯 Node 运行时接口（零 Electron 依赖，适用于纯 Web 服务或 Docker 部署） |
| `@skyhro/workbench-core/preload` | 独立打包好的 Electron 沙箱 preload 脚本（由 `createWorkbenchMain` 自动注入） |
| `@skyhro/workbench-core/shared` | `registerExtraMessages`、设置键注册表、报错格式化与公共模型类型 |
| `@skyhro/workbench-core/renderer` | `WorkbenchApp`（自动识别 Electron `preload` 或浏览器 Web HTTP/SSE 适配器）、UI 基础组件与状态 hooks |
| `@skyhro/workbench-core/style.css` | 统一主题 Token、三栏布局与组件样式 |

## 下游应用最小接入示例

### 1. 主进程与 Web 端共享逻辑

```ts
import { createWorkbenchMain } from "@skyhro/workbench-core/main";
import { createWorkbenchWebServer, type WorkbenchBaseOptions } from "@skyhro/workbench-core/web";

const baseOptions: WorkbenchBaseOptions = {
  migrations: (db) => { /* 执行业务表 CREATE TABLE / PRAGMA user_version */ },
  registerHandlers: (ctx) => {
    ctx.handleApp("hello", (name: string) => `Hi, ${name}`);
  },
};

// Electron 桌面入口
createWorkbenchMain({ ...baseOptions, pagePath: "./dist/ui/index.html" });

// 或纯 Node Web 入口
createWorkbenchWebServer({ ...baseOptions, uiDir: "./dist/ui", port: 4180 });
```

### 2. 渲染进程接入

```tsx
import "@arco-design/web-react/dist/css/arco.css";
import "@skyhro/workbench-core/style.css";
import { WorkbenchApp, desk } from "@skyhro/workbench-core/renderer";
import { Home } from "lucide-react";

<WorkbenchApp
  config={{
    defaultPage: "首页",
    navItems: [
      {
        id: "业务",
        label: "首页",
        icon: Home,
        render: () => <button onClick={() => desk.invoke("hello", "world")}>测试</button>,
      },
    ],
  }}
/>
```

## 升级方式

发布新版本后，下游业务项目只需运行 `pnpm update @skyhro/workbench-core` 即可无痛获取新版外壳、插件引擎与 UI 修复。
