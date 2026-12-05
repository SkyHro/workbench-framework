# 插件作者 SDK

为桌面工作台编写扩展插件（`extension`）、配色主题（`appearance.theme`）、界面风格（`appearance.style`）与多语言包（`i18n.locale`）。SDK 提供完整的 TypeScript 类型与开发闭环命令。

使用 Node.js 24 安装后快速创建并校验插件：

```sh
npm install --save-dev ./workbench-plugin-sdk-2.1.0.tgz
npx workbench-init my-plugin --template sandbox --id team.sample
cd my-plugin
npx workbench-check manifest.json src/activate.ts
npx workbench-run manifest.json src/activate.ts
npx workbench-pack manifest.json src/activate.ts team.sample-1.0.0.json
```

打开工作台「插件市场 → 加载开发目录」可直接挂载工程目录并随时点击「重载」调试，或通过「导入本地插件」导入打包后的 JSON。获得自建市场发布权后，设置 `WORKBENCH_PUBLISH_TOKEN` 发布：

```sh
npx workbench-publish team.sample-1.0.0.json http://127.0.0.1:4179/
```

详细协议见 [plugin-authoring.md](docs/plugin-authoring.md)。
