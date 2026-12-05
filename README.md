# Workbench Framework

Electron 与 Web 双端一致的三栏工作台内核及插件平台 **npm 基础包仓库**（Node.js 24+）。  
业务项目通过 npm 接入即可复用工作台外壳、插件市场与主题体系，并随版本升级同步获取公共能力。

## 核心功能

- **双端外壳**：一套 React 代码同时运行于 Electron 与纯 Node Web，内置三栏布局、导航历史栈与离开保护。
- **搜索与外观**：内置 `⌘K` 全局命令搜索、浅色/深色主题、多语言与通知反馈中心。
- **插件市场与沙箱**：支持 QuickJS 沙箱与 Host 扩展、多市场源切换、本地目录热加载及自助注册上架。

## 界面预览

![Workbench Framework 三栏工作台主界面](docs/assets/workbench-overview.png)

<details>
<summary>查看更多界面：插件市场与全局搜索（⌘K）</summary>

| 插件市场与分类筛选 | 全局快速搜索与跳转（`⌘K`） |
| --- | --- |
| ![插件市场界面](docs/assets/plugin-market.png) | ![全局快速搜索界面](docs/assets/quick-search.png) |

</details>

## 包含的包

| 包名 | 用途 | 文档 |
| --- | --- | --- |
| `@skyhro/workbench-core` | 三栏外壳、双端宿主、插件运行引擎与 UI 组件 | [说明](packages/core/README.md) |
| `@skyhro/workbench-plugin-contract` | 插件清单解析、SemVer 比较与基础插件目录 | [说明](packages/plugin-contract/README.md) |
| `@skyhro/workbench-plugin-sdk` | 插件开发类型与脚手架 / 校验 / 注册 / 发布 CLI | [说明](packages/plugin-sdk/README.md) |
| `@skyhro/workbench-market` | 插件市场服务端（Fastify + SQLite）与静态市场构建 | [说明](packages/market/README.md) |

---

## 快速接入示例与启动命令

UI、样式与状态管理均已内置于 `@skyhro/workbench-core`（已有 `react >= 19` 的项目直接安装主包即可）：

```bash
pnpm add @skyhro/workbench-core
```

### 1. 编写渲染端与宿主入口（完整双端示例见 [packages/core/README.md](packages/core/README.md)）

```tsx
// src/App.tsx —— 渲染进程（仅需引入内置样式与 <WorkbenchApp />）
import "@skyhro/workbench-core/style.css";
import { ActionButton, PageHeader, WorkbenchApp, desk } from "@skyhro/workbench-core/renderer";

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
            render: () => (
              <div style={{ padding: 24 }}>
                <PageHeader
                  title="业务首页"
                  extra={<ActionButton variant="primary" onClick={() => void desk.invoke("hello", "world")}>调用后端</ActionButton>}
                />
              </div>
            ),
          },
        ],
      }}
    />
  );
}
```

```ts
// src/server.ts —— Web 服务启动（Node 24+ 可直接运行；Electron 用 createWorkbenchMain）
import path from "node:path";
import { createWorkbenchWebServer } from "@skyhro/workbench-core/web";

const web = await createWorkbenchWebServer({
  uiDir: path.resolve("dist/ui"),
  port: 4180,
  registerHandlers: (ctx) => ctx.handleApp("hello", (name: string) => `Hi, ${name}`),
});
console.log("Workbench URL:", web.url);
```

### 2. 启动与升级命令

```bash
# 打包前端产物并启动纯 Web 工作台（访问 http://127.0.0.1:4180）
pnpm vite build --outDir dist/ui && node src/server.ts

# 启动 Electron 桌面端（调用 createWorkbenchMain({ pagePath: "./dist/ui/index.html", ... })）
pnpm exec electron dist/main.js

# 同步升级工作台公共外壳与能力
pnpm update @skyhro/workbench-core
```

---

## 插件开发与自助发布

无需管理员分发 Token，作者直接在命令行注册凭据、开发与上架：

```bash
npm i -D @skyhro/workbench-plugin-sdk
npx workbench-register alice "Alice" https://your-market.example/
npx workbench-init my-plugin --template sandbox --id alice.hello
cd my-plugin && npx workbench-publish manifest.json https://your-market.example/ -e src/activate.ts
```

工作台内打开 **插件市场 → 更多 → 加载开发目录** 可免打包实时调试。

---

## 本仓库调试、启动与自动发版

```bash
pnpm install              # 安装依赖
pnpm test                 # 行数检查（<= 250）+ 全包构建 + 类型检查 + 全部测试
pnpm run build            # 构建全部 npm 包及市场静态产物
pnpm --filter @skyhro/workbench-market start  # 本地启动插件市场服务（默认 :4100）
pnpm run release:npm:dry  # 演练版本自增、tarball 打包与改动日志预览
```

- **PR 合入发版**：合入受保护的 `master` 后，[publish-npm.yml](.github/workflows/publish-npm.yml) 自动按提交推断版本（`feat!:` → `major`、`feat:` → `minor`、其余 → `patch`），发布变更包、更新 [CHANGELOG.md](CHANGELOG.md) 并创建 GitHub Release。

架构边界见 [docs/architecture.md](docs/architecture.md)。
