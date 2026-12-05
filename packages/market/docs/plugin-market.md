# 运营共享插件市场

## 服务模式

市场服务采用中心目录与不可变版本包模式：

- `index.json` 返回轻量目录元数据（`schemaVersion: 1`）与各插件最高兼容版本、历史版本条目和 SHA-256 摘要。
- 客户端按需下载 `<id>-<version>.json`，校验 SHA-256 与清单契约后落盘启用；支持离线缓存目录、停用、卸载和回退上一版本。

## 自建与托管

在 Node.js 24 上执行 `pnpm install`，在服务端配置以下环境变量后运行 `pnpm --filter @skyhro/workbench-market start`：

| 变量 | 用途 |
| --- | --- |
| `WORKBENCH_APPLY_INVITE_CODE` | 可选的自助申请邀请码；设置后调用 `POST /publishers/apply` 或 `workbench-register` 需携带匹配邀请码。 |
| `WORKBENCH_PUBLISHERS_FILE` | 可选静态发布者凭据 JSON 路径；除此之外，通过自助申请接口签发的发布者会自动持久化至市场 SQLite。 |
| `WORKBENCH_MARKET_DB` | 市场 SQLite 文件路径，默认 `packages/market/.market.sqlite`。 |
| `PORT` | 监听端口，默认 `4179`（绑定 `127.0.0.1`，对外服务请配合 HTTPS 反向代理）。 |
| `WORKBENCH_RELEASE_MARKET_URL` | 桌面端构建时嵌入的默认 HTTPS 市场根地址。 |
| `WORKBENCH_MARKET_URL` | 运行时临时覆盖的市场根地址。 |

也可使用 `pnpm --filter @skyhro/workbench-market build` 生成纯静态目录（`dist/index.json` 与 `<id>-<version>.json`），直接部署到任意静态站点托管服务（如 GitHub Pages、CDN、Nginx）。

## 授予发布权

运营方可使用生成脚本或手动生成凭据，为外部作者分配唯一命名空间前缀与显示名称，并仅把 Token 的 SHA-256 摘要写入 `WORKBENCH_PUBLISHERS_FILE`：

```sh
pnpm --filter @skyhro/workbench-market run add-publisher -- team 团队工具组
```

生成的配置格式如下：

```json
[
  { "namespace": "team", "publisher": "团队工具组", "tokenSha256": "<64位小写hex>" }
]
```

作者在本地运行：

```sh
WORKBENCH_PUBLISH_TOKEN=<token> npx workbench-publish team.sample-1.0.0.json https://market.example.org/
```

服务端会在 `POST /publish` 时校验 Bearer Token、命名空间归属、客户端兼容范围（`engines.workbench`）及版本号单调递增后写入 SQLite。
