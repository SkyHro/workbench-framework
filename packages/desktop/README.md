# 桌面工作台

Electron + React + Arco Design 三栏桌面应用框架。

## 核心能力

1. **导航外壳**：最左固定图标列常驻功能入口与底部工具按钮（通知与反馈、深浅主题切换、设置）；支持收起/展开二级菜单栏（无二级菜单页自动收起）；支持全局统一或按页面隔离的前进/后退历史导航，以及 `Cmd/Ctrl + K` 全局快速搜索。
2. **示例工作区（[WorkspacePage](src/renderer/features/workspace/WorkspacePage.tsx)）**：内置「工作区概览」与「示例列表」两个子页面，演示数据增删查、全局/实例扩展点（`workspace.overview`、`item.detail`、`item.actions`）挂载与 `StructuredView` 渲染。
3. **插件市场**：支持浏览目录、免安装试用配色与多语言包、本地导入 JSON、挂载开发目录实时重载、以及 `host` 扩展权限授权与插件配置。
4. **通知与反馈**：展示公告并记录主/渲染进程未捕获异常，支持通过 GitHub CLI 或浏览器草稿提交 Issue。
