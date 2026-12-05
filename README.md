# Workbench Framework

通用的 Electron（macOS / Windows / Linux）与 Web 双模三栏工作台内核及插件平台 **npm 基础包仓库**。

本仓库仅维护并向上游发布工作台公共底座（布局外壳、导航栈、设置、多语言、通知反馈、插件运行引擎及插件 SDK），供外部业务项目直接通过 npm 安装接入并无痛升级。

## 仓库包清单

| 包名 | 发布形态 | 职责说明 |
| --- | --- | --- |
| `@skyhro/workbench-core` | **npm 公开包** | 可复用的工作台内核（三栏布局、历史栈、快速搜索、设置、i18n、通知反馈、Electron/Web 双端宿主与插件引擎） |
| `@skyhro/workbench-plugin-contract` | **npm 公开包** | 内核与市场共用的 4 类插件清单解析、SemVer 比较与内置基础插件目录 |
| `@skyhro/workbench-plugin-sdk` | **npm 公开包** | 面向插件作者的扩展点类型与 CLI（`workbench-init` / `check` / `run` / `pack` / `publish`） |
| `@skyhro/workbench-market` | 市场工具/托管 | 内置插件市场服务端（Fastify）与静态目录构建（GitHub Pages 自动部署） |

---

## 一、下游业务项目接入方式（外部 npm 包）

下游业务仓库无需 Fork 或复制任何外壳代码，直接安装内核包及基础 peer/UI 依赖（Node.js 24+）：

```bash
pnpm add @skyhro/workbench-core @arco-design/web-react react react-dom lucide-react zustand
```

1. **主进程 / Web 服务端接入**（[详细 API 示例](packages/core/README.md)）：
   - 桌面端调用 `@skyhro/workbench-core/main` 的 `createWorkbenchMain({ pagePath, migrations, registerHandlers, resolveItem, listItems, ... })`
   - Web 端调用 `@skyhro/workbench-core/web`（纯 Node、零 Electron 依赖）的 `createWorkbenchWebServer({ uiDir, port, ... })`
2. **渲染进程接入**：
   - 引入 `@skyhro/workbench-core/style.css`
   - 渲染 `<WorkbenchApp config={{ defaultPage, navItems, extraMessages, searchEntries, onInit }} />`（自动识别 Electron `preload` 或浏览器 HTTP/SSE 桥接）
3. **随底座升级**：当本仓库对布局、样式或插件底座发布新版本后，业务项目只需执行：
   ```bash
   pnpm update @skyhro/workbench-core
   ```

---

## 二、开发、调试与发布插件（免管理员分配凭据）

外部插件作者只需安装 `@skyhro/workbench-plugin-sdk`：

```bash
npm i -D @skyhro/workbench-plugin-sdk

# 1. 向目标市场自助申请命名空间与发布凭据（自动保存到 ~/.workbench/credentials.json）
npx workbench-register alice "Alice" https://your-market.example/

# 2. 初始化插件工程（支持 sandbox | host | theme | style | locale）
npx workbench-init my-plugin --template sandbox --id alice.hello

# 3. 源码直接打包并一键上架（自动读取本机凭据）
cd my-plugin
npx workbench-publish manifest.json https://your-market.example/ -e src/activate.ts
```

工作台内打开 **插件市场 → 更多 → 加载开发目录** 可免打包热加载调试；打开 **管理市场源** 可增删第三方 HTTPS/本机市场地址；也可用 `workbench-check` / `workbench-run` / `workbench-pack` 分步校验或导出离线单文件包。

---

## 三、本仓库开发与 npm 自增发版

```bash
pnpm install
pnpm test            # 行数校验 + 全包构建 + 类型检查 + 全部单元测试与集成测试
pnpm run build       # 构建全部底座包与静态市场目录（packages/market/dist）
pnpm run release:npm:dry  # 演练版本号自增并验证 tarball 打包，不推送也不修改 git
```

### 发布新版本到 npm

1. **本地手动自增发版**：
   ```bash
   pnpm run release:npm -- --bump patch --from-registry
   # 支持 --bump patch|minor|major  --packages all|core|sdk  --tag next  --registry <url>
   ```
2. **GitHub Actions 自动自增发版**（[publish-npm.yml](.github/workflows/publish-npm.yml)）：
   - 在 GitHub 仓库 Settings → Secrets 配置 `NPM_TOKEN`；
   - 推送改动到 `master`（或 Actions 手动触发），流水线自动测试、对比 npm 当前最新版本自增发版，并将新版本号通过 `[skip ci]` 自动提交回 `master`。

架构边界详见 [docs/architecture.md](docs/architecture.md)。
