# Workbench Framework

通用的 Electron（macOS / Windows / Linux）与 Web 双模三栏工作台内核及插件平台 **npm 基础包仓库**（Node.js 24+）。  
下游业务项目只需通过 npm 安装接入，即可复用并随版本同步升级工作台外壳、插件体系与主题交互。

## 核心功能

- **双端一致外壳**：一套 React 代码同时运行于 Electron 桌面端与纯 Node Web 服务，开箱支持三栏自适应布局、页面前进/后退历史栈与未保存离开拦截。
- **全局检索与外观体系**：内置 `⌘K` / `Ctrl+K` 全局命令搜索、浅色/深色主题切换、多语言切换与通知中心。
- **多源插件市场与沙箱**：支持 QuickJS 沙箱与受权 Host 两类运行模式，内置主题配色、界面风格、多语言包扩展点，支持多市场源切换与热加载本地开发目录。
- **作者自助发插件**：提供 `@skyhro/workbench-plugin-sdk`，作者通过 `workbench-register` 自助申请发布凭据，一条命令直接打包并上架市场。

## 界面预览

**三栏工作台外壳与统一页面头部**

![Workbench Framework 三栏工作台主界面](docs/assets/workbench-overview.png)

<details>
<summary>查看更多界面：插件市场与全局搜索（⌘K）</summary>

| 插件市场与分类筛选 | 全局快速搜索与跳转（`⌘K`） |
| --- | --- |
| ![插件市场界面](docs/assets/plugin-market.png) | ![全局快速搜索界面](docs/assets/quick-search.png) |

</details>

## 包清单

| 包名 | 形态 | 职责 |
| --- | --- | --- |
| `@skyhro/workbench-core` | npm 公开包 | 工作台三栏外壳、导航栈、设置、i18n、通知反馈、双端宿主与插件运行时 |
| `@skyhro/workbench-plugin-contract` | npm 公开包 | 插件清单校验、SemVer 比较与内置基础插件目录 |
| `@skyhro/workbench-plugin-sdk` | npm 公开包 | 插件类型定义与 `workbench-init` / `check` / `run` / `pack` / `register` / `publish` |
| `@skyhro/workbench-market` | 市场工具 | 内置插件市场服务端（Fastify + SQLite）与静态市场目录构建（GitHub Pages） |

---

## 业务项目接入

### 1. 安装依赖

```bash
pnpm add @skyhro/workbench-core @arco-design/web-react react react-dom lucide-react zustand
```

### 2. 双端入口与渲染壳子

```ts
// 主进程（Electron）或纯 Node Web 服务（详细配置见 packages/core/README.md）
import { createWorkbenchMain } from "@skyhro/workbench-core/main";
import { createWorkbenchWebServer } from "@skyhro/workbench-core/web";

const options = {
  registerHandlers: (ctx) => ctx.handleApp("ping", () => "pong"),
};
// createWorkbenchMain({ ...options, pagePath: "./dist/ui/index.html" });
// createWorkbenchWebServer({ ...options, uiDir: "./dist/ui", port: 4180 });
```

```tsx
// 渲染进程
import "@arco-design/web-react/dist/css/arco.css";
import "@skyhro/workbench-core/style.css";
import { WorkbenchApp } from "@skyhro/workbench-core/renderer";
import { LayoutGrid } from "lucide-react";

<WorkbenchApp
  config={{
    defaultPage: "首页",
    navItems: [{ id: "work", label: "工作台", icon: LayoutGrid, render: () => <div>Hello</div> }],
  }}
/>;
```

升级公共底座时只需执行：

```bash
pnpm update @skyhro/workbench-core
```

---

## 插件开发与自助发布

无需管理员分发 Token，作者可直接在终端完成注册、调试与发布（[完整文档](packages/plugin-sdk/README.md)）：

```bash
npm i -D @skyhro/workbench-plugin-sdk

# 1. 自助向目标市场申请命名空间与凭据（保存至 ~/.workbench/credentials.json）
npx workbench-register alice "Alice" https://your-market.example/

# 2. 初始化插件工程（支持 sandbox | host | theme | style | locale）
npx workbench-init my-plugin --template sandbox --id alice.hello

# 3. 修改后一键打包并上架市场
cd my-plugin && npx workbench-publish manifest.json https://your-market.example/ -e src/activate.ts
```

工作台内通过 **插件市场 → 更多 → 加载开发目录** 可免打包实时调试本地插件；市场服务端部署见 [市场说明](packages/market/README.md)。

---

## 仓库开发、自动发版与 Changelog

```bash
pnpm install              # 安装依赖
pnpm test                 # 行数检查（<= 250 行）+ 全包构建 + 类型检查 + 全部测试
pnpm run build            # 构建全量包与静态市场目录
pnpm run release:npm:dry  # 本地演练版本自增、tarball 打包与改动日志预览
```

### CI 自动发版规则（[publish-npm.yml](.github/workflows/publish-npm.yml)）

在 GitHub 仓库 `Settings → Secrets and variables → Actions` 配置 `NPM_TOKEN` 后，MR 合入 `master` 或手动触发工作流将按变更包自动执行：

- **智能判断大/中/小版本（`auto`）**：
  - 提交含 `feat!:` / `BREAKING CHANGE:` → **`major`**（`x+1.0.0`）
  - 提交含 `feat:` → **`minor`**（`x.y+1.0`）
  - 其余修复/优化提交 → **`patch`**（`x.y.z+1`）；首次发版直接使用 `package.json` 初始版本。
- **自动变更日志与 Release**：按提交前缀自动分组更新 [CHANGELOG.md](CHANGELOG.md)，创建 `<pkg>@<version>` Git Tag 与 GitHub Release。
- **受保护分支兼容**：若 `master` 要求 PR 合入且禁止 bot 直推，工作流会自动拉起 `release/bump-*` 分支并创建 PR 同步版本号与 Changelog。

架构详情见 [docs/architecture.md](docs/architecture.md)。
