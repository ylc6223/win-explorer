# `@win-explorer/luban-explorer` 开发引导

本包是独立维护的 LUBAN 风格文件管理器，只依赖 `@win-explorer/core` 和 `@win-explorer/ui/luban`，与 `packages/file-explorer` 互不依赖。

改动本目录前，请先阅读：

1. 根目录 [AGENTS.md](../../AGENTS.md) 中的「二、核心架构与三层组件铁律」与「LUBAN 文件管理器开发约束（R1～R10）」。
2. 日常功能开发、交互修改与重构流程：[.agents/skills/luban-dev-sop/SKILL.md](../../.agents/skills/luban-dev-sop/SKILL.md)。
3. 视觉对齐与截图检查：[.agents/skills/luban-visual-alignment-sop/SKILL.md](../../.agents/skills/luban-visual-alignment-sop/SKILL.md)。
4. 命令表分工与例外说明：[src/commands/README.md](./src/commands/README.md)。

提交前务必跑通：

```sh
pnpm build && pnpm typecheck && pnpm test && pnpm check:treeshake && pnpm exec biome check packages apps
```
