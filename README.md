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

## 快速体验与项目接入

仓库内置了可运行的双端示例工程 **[examples/workbench-app](examples/workbench-app)**（含 SQLite 迁移、前后端 RPC、Web 与 Electron 启动入口）：

```bash
pnpm install
pnpm start:web       # 启动 Web 模式工作台（http://127.0.0.1:4180）
pnpm start:desktop   # 启动 Electron 桌面窗口
```

外部项目接入（已有 `react >= 19` 直接安装主包，样式与基础组件均已内置）：

```bash
pnpm add @skyhro/workbench-core
pnpm update @skyhro/workbench-core   # 同步升级公共底座
```

完整示例与源码结构见 [examples/workbench-app](examples/workbench-app) 及 [packages/core/README.md](packages/core/README.md)。

---

## 插件开发与自助发布

```bash
npm i -D @skyhro/workbench-plugin-sdk
npx workbench-register alice "Alice" https://your-market.example/
npx workbench-init my-plugin --template sandbox --id alice.hello
cd my-plugin && npx workbench-publish manifest.json https://your-market.example/ -e src/activate.ts
```

工作台内通过 **插件市场 → 更多 → 加载开发目录** 可免打包调试；插件工程示例见 [packages/plugin-sdk/examples](packages/plugin-sdk/examples)。

---

## 仓库校验与自动发版

```bash
pnpm test                                      # 行数检查（<= 250）+ 构建 + 类型检查 + 全部测试
pnpm run build                                 # 构建全部 npm 包与市场静态产物
pnpm --filter @skyhro/workbench-market start   # 本地启动插件市场服务（默认 :4100）
pnpm run release:npm:dry                       # 演练版本递增与改动日志预览
```

PR 合入 `master` 后，[publish-npm.yml](.github/workflows/publish-npm.yml) 按提交前缀自动判断版本（`feat!:` → `major`、`feat:` → `minor`、其余 → `patch`），发布变更包并生成 [CHANGELOG.md](CHANGELOG.md) 与 GitHub Release。架构边界见 [docs/architecture.md](docs/architecture.md)。
