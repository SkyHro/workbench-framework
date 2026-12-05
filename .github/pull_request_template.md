## 变更说明

<!-- 请简述本次改动的目的与主要实现内容 -->

## 改动范围

- [ ] `@skyhro/workbench-core`
- [ ] `@skyhro/workbench-plugin-contract`
- [ ] `@skyhro/workbench-plugin-sdk`
- [ ] 文档 / CI / 工具脚本

## 提交与版本说明

合入 `master` 后，GitHub Actions 将按以下规则自动发版与生成 Changelog：
- `fix:` / `refactor:` / `docs:` 等常规提交：自动递增 **patch**（`x.y.(z+1)`）
- `feat:` 提交：自动递增 **minor**（`x.(y+1).0`）
- `feat!:` 或含 `BREAKING CHANGE:`：自动递增 **major**（`(x+1).0.0`）

## 验证清单

- [ ] 本地已执行 `pnpm test` 通过（含行数校验、类型检查与全部单测）
