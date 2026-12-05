# 工作台插件契约

桌面端和市场服务通过这个私有包读取同一种插件清单、解析市场目录和比较插件版本。

| 输入 | 使用方式 |
| --- | --- |
| 插件 JSON | 从 `@skyhro/workbench-plugin-contract` 导入 `parsePackage`，传入解析后的 JSON，获得已校验的清单。 |
| 市场目录 JSON | 调用 `parseIndex` 读取当前与历史版本的目录条目。 |
| 版本号 | 从 `@skyhro/workbench-plugin-contract/version` 导入 `comparePluginVersions`。 |
| 内置目录 | 通过 `@skyhro/workbench-plugin-contract/catalog.json` 读取。 |

编写可安装插件时使用[插件作者 SDK](../plugin-sdk/README.md)。
