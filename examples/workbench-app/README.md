# Workbench App Example

可运行最小双端示例工程，演示如何基于 `@skyhro/workbench-core` 启动 **Web 服务端** 与 **Electron 桌面端**。

## 启动命令

```bash
# 仓库根目录运行
pnpm start:web       # 构建 UI 与宿主后启动 Web 工作台（默认 http://127.0.0.1:4180）
pnpm start:desktop   # 构建 UI 与宿主后启动 Electron 桌面窗口

# 或在本目录单独运行
pnpm run start:web
pnpm run start:desktop
pnpm test
```

> 若将该目录复制到独立仓库使用，只需将 `package.json` 中的 `"@skyhro/workbench-core": "workspace:*"` 替换为 `"^0.1.0"`（或最新版本号）后执行 `pnpm install`。
