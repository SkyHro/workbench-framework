# Workbench Core (`@skyhro/workbench-core`)

三栏双端（Electron + Web）工作台外壳与插件运行时（需 Node.js 24+，peer 依赖 `react >= 19`、`react-dom >= 19`）。UI 组件库、样式与状态管理均已内置，无需额外安装或引入。

## 安装

```bash
pnpm add @skyhro/workbench-core
pnpm add -D electron vite @vitejs/plugin-react typescript   # 按实际运行端按需安装
```

## 导出入口

| 入口 | 用途 |
| --- | --- |
| `@skyhro/workbench-core/main` | `createWorkbenchMain`、`createWorkbenchWebServer` 与核心 Store |
| `@skyhro/workbench-core/web` | 纯 Node Web 服务入口（零 Electron 依赖） |
| `@skyhro/workbench-core/preload` | 内置 Electron 沙箱 preload 脚本（由框架自动注入） |
| `@skyhro/workbench-core/shared` | 多语言注册、设置键注册表与公共类型 |
| `@skyhro/workbench-core/renderer` | `WorkbenchApp`、`PageHeader`、`ActionButton`、`desk` 与状态 hooks |
| `@skyhro/workbench-core/style.css` | 统一主题 Token 与完整组件样式（已内置基础 UI 样式） |

---

## 完整接入示例（Web + Electron 双端）

### 1. 共享后端逻辑（`src/options.ts`）

```ts
import type { WorkbenchBaseOptions } from "@skyhro/workbench-core/web";

export const baseOptions: WorkbenchBaseOptions = {
  title: "My Workbench",
  migrations: (db) => {
    db.exec("CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY, text TEXT NOT NULL)");
  },
  registerHandlers: (ctx) => {
    ctx.handleApp("notes:add", (text: string) => {
      ctx.db.prepare("INSERT INTO notes (text) VALUES (?)").run(text);
      ctx.notifyApp("notes:changed");
      return ctx.db.prepare("SELECT id, text FROM notes ORDER BY id DESC").all();
    });
    ctx.handleApp("notes:list", () => {
      return ctx.db.prepare("SELECT id, text FROM notes ORDER BY id DESC").all();
    });
  },
};
```

### 2. 双端启动入口

```ts
// src/web.ts —— 纯 Web 模式（零 Electron 依赖）
import path from "node:path";
import { createWorkbenchWebServer } from "@skyhro/workbench-core/web";
import { baseOptions } from "./options.js";

const server = await createWorkbenchWebServer({
  ...baseOptions,
  uiDir: path.resolve("dist/ui"),
  port: 4180,
});
console.log("Web Workbench ready:", server.url);
```

```ts
// src/main.ts —— Electron 桌面端入口
import path from "node:path";
import { createWorkbenchMain } from "@skyhro/workbench-core/main";
import { baseOptions } from "./options.js";

createWorkbenchMain({
  ...baseOptions,
  pagePath: path.resolve("dist/ui/index.html"),
});
```

### 3. 前端页面渲染（`src/App.tsx`）

```tsx
import "@skyhro/workbench-core/style.css";
import { ActionButton, PageHeader, WorkbenchApp, desk } from "@skyhro/workbench-core/renderer";
import { useEffect, useState } from "react";

export function App() {
  const [notes, setNotes] = useState<Array<{ id: number; text: string }>>([]);

  useEffect(() => {
    void desk.invoke<typeof notes>("notes:list").then(setNotes);
    return desk.subscribe("notes:changed", () => void desk.invoke<typeof notes>("notes:list").then(setNotes));
  }, []);

  return (
    <WorkbenchApp
      config={{
        defaultPage: "概览",
        navItems: [
          {
            id: "work",
            label: "工作台",
            icon: () => <span>⌘</span>,
            render: () => (
              <div style={{ padding: 24 }}>
                <PageHeader
                  title="记事列表"
                  extra={
                    <ActionButton variant="primary" onClick={() => void desk.invoke("notes:add", `Note ${Date.now()}`)}>
                      新增条目
                    </ActionButton>
                  }
                />
                {notes.map((n) => <div key={n.id}>{n.text}</div>)}
              </div>
            ),
          },
        ],
      }}
    />
  );
}
```

---

## 构建与启动命令

```json
{
  "scripts": {
    "build:ui": "vite build --outDir dist/ui",
    "build:host": "tsc -p tsconfig.host.json",
    "start:web": "pnpm run build:ui && node src/web.ts",
    "start:desktop": "pnpm run build:ui && pnpm run build:host && electron dist/main.js"
  }
}
```

- **启动 Web 服务**：`pnpm run start:web`（浏览器打开 `http://127.0.0.1:4180`）
- **启动 Electron 桌面窗口**：`pnpm run start:desktop`
- **随上游底座升级**：`pnpm update @skyhro/workbench-core`
