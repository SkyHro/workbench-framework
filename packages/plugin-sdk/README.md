# 插件作者 SDK

为工作台编写扩展插件（`extension`）、配色主题（`appearance.theme`）、界面风格（`appearance.style`）与多语言包（`i18n.locale`）。SDK 提供完整的 TypeScript 类型与极简开发发布 CLI。

使用 Node.js 24+ 安装后，只需 3 步完成插件创建、打包与自助上架（无需市场管理员离线发 Token）：

```sh
npm install --save-dev @skyhro/workbench-plugin-sdk

# 1. 向市场自助申请命名空间并保存凭据到 ~/.workbench/credentials.json
npx workbench-register alice "Alice" http://127.0.0.1:4179/

# 2. 初始化插件工程（支持 sandbox | host | theme | style | locale）
npx workbench-init my-plugin --template sandbox --id alice.sample
cd my-plugin

# 3. 源码直接打包并发布（自动使用本机保存的凭据）
npx workbench-publish manifest.json http://127.0.0.1:4179/ -e src/activate.ts
```

日常调试时，可在工作台打开「插件市场 → 更多 → 加载开发目录」挂载源码目录一键重载；也可使用 `workbench-check`、`workbench-run`、`workbench-pack` 分步校验试跑与离线导出 JSON。

详细协议见 [plugin-authoring.md](docs/plugin-authoring.md)。
