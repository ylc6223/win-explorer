---
name: figma-workflow
description: 编排 Codex 中的 Figma MCP 工作流。用户希望从 Figma 设计稿实现 React/TypeScript 页面、分析 Figma 图层与变量、或者在 Figma 画布上创建修改页面/组件/变量/Auto Layout 时使用。根据任务自动选择 figma-design-to-code、figma-use、figma-generate-design、figma-generate-library 等专业 Skills；验证 MCP 工具、项目规范、权限及实际执行结果。
---

# Figma 工作流编排（Codex）

本 Skill 是**编排器**，不是 Figma MCP Server，也不取代 Figma 专业 Skill 的详细规则。优先读取当前环境中安装的专业 Skill，调用真实 MCP 工具。不要声称在 ChatGPT 可用的工具一定在本地 Codex 可用。

## 1. 任务识别与路由

| 用户意图                                | 需要的专业指导                                   | 关键工具（存在时）                                                     | 交付成果                          |
| --------------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------- | --------------------------------- |
| Figma 设计转 React/其他代码             | `figma-design-to-code`                           | `get_design_context`, `get_screenshot`, `get_variable_defs`, 资源工具  | 项目代码、检查与差异说明          |
| 解释 Figma 结构、变量、组件、样式、截图 | 无强制专业 Skill；需脚本级检查时加载 `figma-use` | `get_metadata`, `get_screenshot`, `get_variable_defs`, `get_libraries` | 结构分析报告，默认只读            |
| 在 Figma 创建/更新页面、弹窗、侧边栏    | `figma-use` + `figma-generate-design`            | `use_figma`, `get_screenshot`, `search_design_system`                  | 原生可编辑设计、节点 ID、视觉验证 |
| 创建/更新组件、变体、变量、主题和库     | `figma-use` + `figma-generate-library`           | `use_figma`, `get_libraries`, `search_design_system`                   | 组件或设计系统、结构与绑定验证    |
| 既设计又实现代码                        | 分解为只读发现 → 设计/代码实施 → 分别验证        | 按阶段使用工具                                                         | 两类交付与一致性说明              |

若需要**新建 Figma 文件**，先加载可用的 `figma-create-new-file` 专业 Skill；**Code Connect** 任务优先加载 `figma-code-connect`（如已安装）。不是每个任务都必须读取所有专业 Skills。

## 2. 前置检查

1. 判断运行环境是 Codex CLI、Codex app 还是 ChatGPT，不跨运行环境假设配置已共享。
2. 枚举当前可用的 Skills、Figma MCP 工具及认证状态。**只有安装和可访问的专业 Skill 才能称为已加载。** 如果无法读取其文件或技能资源，说明缺失；尝试可用的官方文档与 [fallback.md](references/fallback.md) 的最小保守工作流。绝不虚构已执行的 Skill。
3. 获取文件/选中节点链接（如需要）；解析 `fileKey`、`nodeId`，不得猜测节点 ID。读取整个文件时可使用文件级工具。
4. 识别读写权限和文件类型：Design、FigJam、Slides、Make 的可用工具可能不同。
5. 读取 [tool-routing.md](references/tool-routing.md) 对应小节，**只读取所选任务需要的参考文件**。

## 3. 专业 Skill 组合规范

- 设计转代码：加载 `figma-design-to-code`，遵守其关于 `get_design_context` 的强制步骤、截图、资源、代码复用和验证要求。
- 脚本级读写：调用 `use_figma` **之前**加载 `figma-use`；使用其最新 API、字体、颜色、页面切换、返回 ID 和错误恢复规则。
- 整页/多区块画布创作：在 `figma-use` 基础上加载 `figma-generate-design`，先发现设计系统，再创建可编辑 Frame/组件实例。
- 组件、变体、变量/主题：在 `figma-use` 基础上加载 `figma-generate-library`，严格限定所需范围。
- 当专业 Skill 的最新规则与本编排器的简述冲突时，以**实际加载的最新版专业 Skill 和 Figma API 文档**为准；本 Skill 仍负责确认任务范围和交付验收。
- 不要把“加载 Skill”理解成自动安装、连接 MCP 或授予编辑权限。专业 Skill 只提供操作指导。

## 4. 三种主要执行路径

### A. 设计稿 → React

1. 先加载设计转代码专业 Skill，读取目标 Frame 的高保真设计上下文与截图；遇到稀疏上下文继续读取对应子节点。
2. 在修改代码前，检查 `package.json`、路由、已有 React 组件、图标、主题、样式、设计令牌及 Code Connect 映射。
3. 优先遵循现有仓库规则（含 `AGENTS.md`）。**React、TypeScript、Ant Design v5、Tailwind CSS 是可配置倾向，不是对所有项目的假设**。
4. 用语义化代码还原布局与交互；截图只是比较依据，不能作为完整 UI 代码的图片替身。复用正确的静态资源，避免临时 Figma URL 留在最终代码中。
5. 运行可用的类型检查、lint、测试或构建；仅报告实际执行过的检查。可视化对照设计截图，指出仍存在的差异。

### B. 设计稿理解（只读）

1. 根据需求读取设计上下文、节点层级/尺寸、变量定义及截图。
2. 区分组件实例与普通节点、本地变量与库变量；不能从本地变量列表为空推断设计系统没有变量。
3. 用中文输出：页面概览、层级、布局尺寸、变量与样式、复用组件、资源和潜在问题；未知信息明确标注。
4. **未经明确授权不得修改 Figma 文件**。

### C. 创建 / 修改 Figma 设计

1. 按目标加载 `figma-use` + `figma-generate-design`（页面）或 `figma-generate-library`（组件/变量）。
2. 先查现有组件、变量、样式与目标页面，优先复用现有设计系统；保留已有命名和约束。
3. 创建真正可编辑的节点与 Auto Layout；不可用完整页面的平面截图代替原生图层。
4. 修改前确定范围，不重建无关组件；危险删除/覆盖须经过用户明确授权。写入过程中返回全部创建/修改的节点 ID，并保留结构检查证据。
5. 组合完成后至少进行一次整体视觉核对；出现问题进行针对性修复与复核。必须如实披露资产、权限和工具限制。

## 5. 通用验收与失败分支

- 只读任务：检查报告是否区分已证实与推测；确认没有写入。
- 代码任务：检查资源、静态 UI、交互、类型与构建、设计截图差异；不修改无关业务。
- 画布任务：检查原生可编辑性、组件实例、变量绑定、Auto Layout、字体、溢出、重叠、节点 IDs。
- MCP 不可用：不要假装访问 Figma；可以只提出连接步骤或对已提供的截图进行有限分析。
- 专业 Skill 不可用但 MCP 可用：使用 [fallback.md](references/fallback.md) 的受限流程，并说明不能声称已按对应专业 Skill 执行。
- Figma 工具不支持特定操作：明确写出限制，不能无声替换成截图或静态代码。

## 6. 需要时读取的文件

- [tool-routing.md](references/tool-routing.md)：各意图的工具优先级、可选/必选前置条件。
- [fallback.md](references/fallback.md)：官方专业 Skill 缺失或工具不可用时的安全退化行为。
- [codex-install.md](references/codex-install.md)：全局与项目级安装、MCP 授权和诊断。
- [examples.md](references/examples.md)：可直接复制的 Codex 中文示例提示词。
- [sources.md](references/sources.md)：官方文档及专业 Skill 原始仓库。

## 7. 输出习惯

用中文总结任务模式、已读取的 Skill、使用过的 MCP 工具、实际完成情况和剩余问题。只对成功调用过的工具、已发生的文件修改和已执行的验证作完成声明。
