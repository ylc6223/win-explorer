# Codex 安装与排障

推荐：一套 Figma MCP 连接 + 全局安装专业 Skills + 全局安装编排 Skill。针对某个仓库的 React/样式/代码规范写入该仓库 `AGENTS.md`，而不是重复安装所有 Skills。

## 1. Figma MCP

Codex CLI 环境可以尝试：

```bash
codex mcp add figma --url https://mcp.figma.com/mcp
codex mcp list
```

登录授权和插件支持以 Figma 官方最新文档与当前 Codex 版本为准。若 Codex app 提供 Figma 插件，可通过插件安装授权，避免重复添加服务器。

## 2. Skills

在 Codex 中通过 `/skills` 检查已识别技能；可以全局安装到 `~/.codex/skills/<skill-name>/`；项目共享的 Skill 可放在项目根下 `.agents/skills/<skill-name>/`。不同版本/配置下支持位置可能变化，检查 Codex 官方说明。

推荐全局目录：

```text
~/.codex/skills/
  figma-workflow/
  figma-use/
  figma-design-to-code/
  figma-generate-design/
  figma-generate-library/
```

专业 Skills 可从 https://github.com/figma/mcp-server-guide/tree/main/skills 获取（连同 references/scripts 一并复制）。如官方插件已自动提供这些 Skills，不要重复安装同名项。

## 3. 诊断

1. 在 Codex 输入 `/skills` 检查是否识别 `figma-workflow` 和专业 Skills。
2. 执行 `codex mcp list` 检查 Figma MCP 配置，或在 app 中检查连接授权。
3. 先用一个有权限的 Figma Frame 链接进行只读截图与结构分析。
4. 再在测试文件中验证写入；不要一开始就修改生产设计系统。

## 4. 项目习惯

`AGENTS.md` 可以写“本项目使用 React+TypeScript+Ant Design v5+Tailwind CSS；优先复用现有组件与设计变量；不要未经要求修改路由、接口和无关业务”。详细具体规范以当前仓库实际实现为准。

**ChatGPT 的内置 Figma 连接不是 Codex 本地 MCP 配置，也不会自动将 ChatGPT 内置专业 Skill 写入项目目录。**
