# 市场服务开发

- [server.mts](src/server.mts) 管理 Fastify 路由。上传先鉴权，再读取最多 2 MiB 的原始请求体。存储、下载和 SHA-256 使用同一份字节。
- [registry.mts](src/registry.mts) 管理发布者权限和 SQLite 事务。重传相同版本和内容可重试，内容变化须提高版本。清单校验和版本比较复用 [plugin-contract](../plugin-contract/AGENTS.md)。
- [assets/plugins](assets/plugins/) 存放内置版本包。调整内置内容时同步[目录清单](../plugin-contract/assets/catalog.json)并运行本包的 `pnpm run build`。[构建脚本](scripts/build.mts) 校验摘要，将目录、版本包和用当前源码构建的 SDK 压缩包写入 `dist/`。
- 改 HTTP 行为后在本包运行 `pnpm test`。改发布或版本选择后在仓库根运行 `pnpm test`，覆盖桌面安装、更新、回退和离线恢复。
