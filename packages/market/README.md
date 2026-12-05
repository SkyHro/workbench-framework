# 插件市场

市场提供插件目录和按版本下载。作者获得发布权限后，可通过 SDK 上传插件。

| 操作 | 方法 |
| --- | --- |
| 浏览公开市场 | 打开工作台「插件市场」，点击「刷新市场」获取最新兼容版本。 |
| 启动本机市场 | 在已安装依赖的仓库根目录运行 `pnpm --filter @workbench/market start`，默认目录地址为 `http://127.0.0.1:4179/index.json`。 |
| 连接本机市场 | 在另一个终端运行 `WORKBENCH_MARKET_URL=http://127.0.0.1:4179/ pnpm start`。 |

发布凭据、持久化、自建部署与版本撤回见[市场运营说明](docs/plugin-market.md)。

## 工作台公告

桌面端从市场根目录读取 `announcements.json`。自建服务默认读取 `assets/announcements.json`，可用 `WORKBENCH_ANNOUNCEMENTS_FILE` 指向运营方维护的文件。
