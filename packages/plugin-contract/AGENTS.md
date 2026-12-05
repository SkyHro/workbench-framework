# 插件契约开发

- [src/index.ts](src/index.ts) 集中校验主机支持的插件和市场目录。扩展类插件复用 SDK 的作者协议。调整格式时同时核对市场和桌面端对已发布版本的读取。
- [版本比较](src/version.ts) 和[内置目录](assets/catalog.json) 有独立导出路径。移动文件时同步 package.json 的 exports 及[桌面打包清单](../desktop/scripts/package-macos.mts)。
- 在本包执行 `pnpm run build` 生成代码与声明。契约变更在仓库根执行 `pnpm test`。修改内置目录时另运行 `pnpm --filter @skyhro/workbench-market build` 校验版本包摘要。
