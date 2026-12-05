# Workbench Framework

基于 Electron（macOS / Windows / Linux）+ Web 双模运行的模块化三栏工作台与插件平台框架。

## 仓库包结构

| 包名 | 路径 | 职责说明 |
| --- | --- | --- |
| `@skyhro/workbench-core` | [packages/core](packages/core/README.md) | 可复用的工作台内核（三栏外壳、导航栈、设置、i18n、通知反馈、双端运行时、插件引擎与多市场源） |
| `@skyhro/workbench-desktop` | [packages/desktop](packages/desktop/README.md) | 基于内核的示例应用，演示桌面/Web 启动入口、示例业务页与打包配置 |
| `@skyhro/workbench-market` | [packages/market](packages/market/README.md) | 插件市场 Fastify 服务端与静态目录生成工具 |
| `@skyhro/workbench-plugin-contract` | [packages/plugin-contract](packages/plugin-contract/README.md) | 底座与市场共用的 4 类插件清单解析、SemVer 比较与内置目录 |
| `@skyhro/workbench-plugin-sdk` | [packages/plugin-sdk](packages/plugin-sdk/README.md) | 给外部插件作者独立安装的 SDK 类型定义与 5 个脚手架 CLI |

---

## 一、快速启动（本地桌面端 & Web 端）

需要 **Node.js 24+** 与 **pnpm 8+**（支持核心特性包含 `node:sqlite` 与 `--permission` 沙箱）：

```bash
git clone git@github.com:SkyHro/workbench-framework.git
cd workbench-framework
pnpm install

# 启动 Electron 桌面端（自动构建核心包并拉起本机测试市场）
pnpm start

# 启动 Web 版工作台（内置 Node HTTP + SSE 服务，默认访问 http://127.0.0.1:4180/）
pnpm run start:web

# 运行全量行数检查、类型检查、构建与测试
pnpm test
pnpm run build
```

---

## 二、业务开发指南

### 方式 A：基于本仓库直接开发产品

所有框架底座都已收敛至 `@skyhro/workbench-core`，业务改造集中在 `packages/desktop/` 内，避免修改 `packages/core/` 源码以便后续合并上游升级：

1. **数据库与实体**：修改 [migrations.ts](packages/desktop/src/main/migrations.ts) 维护 SQLite `PRAGMA user_version` 迁移，并在 [workspace-store.ts](packages/desktop/src/main/workspace-store.ts) 增删业务数据表操作。
2. **主进程 / Web 服务端接口**：在 [workspace-handlers.ts](packages/desktop/src/main/workspace-handlers.ts) 中通过 `ctx.handleApp("channel", fn)` 注册业务方法、`ctx.notifyApp("event", payload)` 推送事件；桌面与 Web 入口共用 [app-options.ts](packages/desktop/src/main/app-options.ts)。
3. **前端页面与导航**：在 [desktop/src/renderer/main.tsx](packages/desktop/src/renderer/main.tsx) 配置 `WorkbenchAppConfig`（`navItems` 左侧图标栏入口、`subpages` 二级菜单、`searchEntries` 全局搜索、`extraMessages` 业务词条），具体页面放在 `src/renderer/features/`，通过 `desk.invoke(...)` 与 `desk.subscribe(...)` 调用后端接口。
4. **桌面安装包打包**：
   ```bash
   pnpm --filter @skyhro/workbench-desktop run verify:release  # 验证市场连通与内置插件安装
   pnpm --filter @skyhro/workbench-desktop run package:mac     # 构建 macOS 安装包（release/）
   pnpm --filter @skyhro/workbench-desktop run package:win     # 构建 Windows 安装包（release/）
   ```

### 方式 B：独立项目通过 npm 依赖接入并无痛升级

如果你把本框架作为外部 npm 包引入独立业务仓库：

```bash
pnpm add @skyhro/workbench-core @arco-design/web-react react react-dom lucide-react zustand
```

具体最小装配示例见 [packages/core 说明文档](packages/core/README.md)。框架更新后只需在业务项目执行：

```bash
pnpm update @skyhro/workbench-core
```

---

## 三、开发、调试与发布插件

外部插件作者无需克隆本仓库，只需安装 `@skyhro/workbench-plugin-sdk`：

```bash
npm i -D @skyhro/workbench-plugin-sdk

# 1. 初始化插件工程（支持 sandbox | host | theme | style | locale）
npx workbench-init my-plugin --template sandbox --id team.hello

# 2. 校验清单、本地试跑并打包成单文件 .json
cd my-plugin
npx workbench-check manifest.json src/activate.ts
npx workbench-run manifest.json src/activate.ts
npx workbench-pack manifest.json src/activate.ts dist/team.hello-1.0.0.json

# 3. 上传发布到自建或公共插件市场（需先向市场管理员申请发布 Token）
WORKBENCH_PUBLISH_TOKEN=<token> npx workbench-publish dist/team.hello-1.0.0.json https://your-market.example/
```

**免打包开发热重载**：在工作台客户端打开 **插件市场 → 更多 → 加载开发目录**，选择插件根目录即可直接挂载源码实时调试与一键重载。

---

## 四、插件市场服务与多市场源

- **启动本地可发布市场**：`pnpm --filter @skyhro/workbench-market start`（默认 `http://127.0.0.1:4179/`）。
- **生成发布者凭据**：`pnpm --filter @skyhro/workbench-market run add-publisher -- <namespace> <publisher>`，生成写入 `WORKBENCH_PUBLISHERS_FILE` 的作者配置与发布 Token。
- **生成静态市场目录**：`pnpm --filter @skyhro/workbench-market build`，产物位于 `packages/market/dist/`；提交到 `master` 时 [market-pages.yml](.github/workflows/market-pages.yml) 会自动发布到 GitHub Pages。
- **客户端接入多个市场源**：用户在工作台打开 **插件市场 → 更多 → 管理市场源**，可新增第三方 HTTPS/本机 HTTP 市场根地址，切换启停并聚合安装各来源插件。

---

## 五、npm 自增版本发布

本仓库内置统一发版脚本 [release-npm.mts](scripts/release-npm.mts) 与 GitHub Actions 自动发布流水线 [publish-npm.yml](.github/workflows/publish-npm.yml)，按拓扑顺序发布 `@skyhro/workbench-plugin-sdk`、`@skyhro/workbench-plugin-contract`、`@skyhro/workbench-core`：

```bash
# 本地演练（检查测试 + 自增版本号 + 打包验证 tarball，不真实推送也不修改 git 文件）
pnpm run release:npm:dry

# 手动发布到 npm（自动将 patch 版本 +1 并重写 workspace:* 为真实版本）
pnpm run release:npm -- --bump patch --from-registry
# 可选参数：--bump minor|major  --packages all|core|sdk  --tag next  --registry <url>
```

**GitHub Actions 全自动发版**：在 GitHub 仓库 Settings → Secrets 中配置 `NPM_TOKEN` 后：
- 每当推送到 `master` 且改动 `packages/core/**`、`packages/plugin-contract/**`、`packages/plugin-sdk/**` 时，自动对比 npm 当前最新版本自增 `patch` 发布，并自动回写版本号提交到 `master`；
- 也可以在 GitHub Actions 页面手动触发 `Publish Packages to npm`，选择 `patch` / `minor` / `major` 与 `dry_run`。

---

## 六、常用环境变量

| 变量 | 用途 |
| --- | --- |
| `PORT` / `HOST` | Web 模式监听端口（默认 `4180`）与主机；或市场服务端口（默认 `4179`） |
| `WORKBENCH_DATA_DIR` | Web 模式 SQLite 数据目录（默认 `packages/desktop/.web-data`） |
| `WORKBENCH_MARKET_URL` | 运行时覆盖内置默认市场根地址 |
| `WORKBENCH_RELEASE_MARKET_URL` | 构建桌面应用时嵌入的默认 HTTPS 市场地址 |
| `WORKBENCH_PUBLISHERS_FILE` | 市场服务端发布者凭据 JSON 路径 |
| `WORKBENCH_PUBLISH_TOKEN` | 插件作者执行 `workbench-publish` 时的 Bearer 凭据 |
| `NPM_TOKEN` | GitHub Actions 自动向 npm 发布包所需的 Access Token |

架构边界说明见 [docs/architecture.md](docs/architecture.md)。
