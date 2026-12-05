# 插件作者协议

## 1. 插件种类

- `extension`（`apiVersion: 2`）：可执行扩展逻辑，支持 `sandbox`（QuickJS Worker）和 `host`（受限 Node 子进程）。
- `appearance.theme`（`apiVersion: 1`）：浅色/深色语义配色，支持多套变体与免安装试用。
- `appearance.style`（`apiVersion: 3`）：界面风格预设（`clean` / `compact` / `sketch`）与白名单 Token。
- `i18n.locale`（`apiVersion: 4`）：多语言词条包，支持免安装试用与设置内实时切换。

## 2. 扩展点（Slot）

- `workspace.overview`：工作区概览页全局扩展区域。
- `workbench.page`：主导航侧栏下方的独立扩展页面。
- `item.detail`：条目详情页扩展面板。
- `item.actions`：条目操作栏触发按钮。

## 3. 上下文与宿主能力

扩展入口导出 `activate(context, api?)`，可返回纯文本或 `StructuredView`（支持 `markdown`、`metric`、`badge`、`keyValue`、`table`、`section`、`actions`、`form` 积木）。

声明 `runtime: "host"` 并申请 `permissions` 后，可通过 `api.storage`（私有 KV）和 `api.workbench`（`refresh`、`navigate`、`notify`）与宿主交互。
