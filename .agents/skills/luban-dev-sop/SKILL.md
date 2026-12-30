---
name: luban-dev-sop
description: >-
  LUBAN 版文件管理器（packages/luban-explorer 与 packages/ui/src/components/luban/）的标准开发与迭代 SOP。
  用于新增功能、改动交互、重构状态或扩展适配器协议；涉及 Figma 视觉还原与像素对齐时配合 luban-visual-alignment-sop 使用。
---

# LUBAN 文件管理器标准开发 SOP

这份文档规定了在 `packages/luban-explorer` 和 `packages/ui/src/components/luban/` 中进行日常功能开发、交互修改和重构时的统一流程。动手前按这里核对边界和步骤，可以避免把业务扩展混进核心文件管理逻辑，也避免漏掉测试和样式登记。

## 一、动手前先问 3 个问题（职责边界自检）

每次准备改代码或加新功能前，先确认下面三件事：

1. **这是通用文件管理能力，还是 LUBAN 的可选业务扩展？**  
   浏览、选区、排序、新建、重命名、复制、移动、删除是通用能力；标签、磁盘空间、传输列表、压缩解压、文件共享属于可选扩展，必须通过可选的 `lubanAdapter` 和独立 Context 接入，不能写进核心流程。
2. **这次改动改变的是“屏幕上显示哪些条目”，还是“文件数据本身”？**  
   只改变显示列表（如筛选、搜索、收藏视图）时，只扩展 `useDisplayedItems()`；改变文件数据时，必须走命令表，并在操作成功后通过通用信号通知刷新。
3. **如果宿主不传这个扩展适配器，剩下的文件管理器能否正常运行？**  
   必须能。未传入某项可选能力时，对应入口应隐藏或禁用，且核心层不能发出多余请求或保留死假设。

## 二、5 步标准作业流程

### 第 1 步：核对包边界

- 确认改动落在 `packages/luban-explorer/` 或 `packages/ui/src/components/luban/`。
- 不要顺手修改 `packages/core/`、`packages/file-explorer/` 或只读的 `packages/ui/src/components/ui/`（确实需要修改 `packages/core/` 时，先按 `docs/specs/CORE-UPSTREAM-DIFF.md` 单独评估）。
- `packages/luban-explorer` 只依赖 `@win-explorer/core` 和 `@win-explorer/ui/luban`，不得导入 `@win-explorer/file-explorer`、`@win-explorer/ui` 主入口、`@win-explorer/ui/shadcn` 或 `radix-ui`。
- 需要新增通用基础控件时，先在 `packages/ui/src/components/luban/` 中组合 `components/ui/` 实现，并同步在 `packages/ui/src/styles/luban/theme.css` 的 `@source` 和 `scripts/check-ui-treeshake.mjs` 的 LUBAN 白名单中登记（R9）。

### 第 2 步：按场景对号入座

| 开发场景 | 标准做法 | 对应约束 |
| :--- | :--- | :--- |
| 新增操作、按钮、右键菜单项或快捷键 | 在 `commands/types.ts` 和 `commands/useCommandTable.ts` 中登记命令（`isEnabled` 保持纯函数），组件和快捷键只按命令名调用；禁止组件直接调用 `storeApi.getState()` 的导航或写操作（地址栏输入跳转等例外须写进 `commands/README.md`）。 | R1 |
| 新增筛选视图或改变显示列表 | 只扩展 `hooks/useDisplayedItems.ts`，让列表、全选、鼠标/键盘连选、状态栏、预览面板、主按钮选区汇总全部从这里读取，不要在各组件里各自写 `if (某某模式)`。 | R2、R3 |
| 处理来自扩展接口的列表项选区 | 当显示条目不在 core 当前目录中时，全选使用 `setSelection`，鼠标和键盘 Shift 连选使用 `selectRangeInItems`，选区汇总使用 `resolveSelectedItems` / `summarizeSelectedItems`。写入操作前要有测试确认目标就是屏幕选中项。 | R3 |
| 新增异步请求或错误处理 | 所有失败必须走 `reportError(error, { operation, ... })`，严禁 `.catch(() => {})` 或 `.catch(() => setX([]))` 吞错。新增 `operation` 时，同步在 `errors/messages.ts` 补中文文案，并确认是否加入 `INLINE_OPERATIONS`（页面原位已报错则不再弹轻提示）。 | R4 |
| 扩展数据写入或操作后刷新 | 核心层只在文件操作成功后递增通用 `mutationSeq` 信号，不直接调用标签或磁盘接口。各可选扩展模块按需监听 `mutationSeq` 或在写入成功后调用 core 的 `invalidate`；不要在组件里另存一份临时覆盖数据。 | R5 |
| 读取或新增 `FileItem.meta` 扩展字段 | 在 `types/meta.ts` 中补充字段定义，并通过 `getLubanMeta(item)` 读取，业务代码里不写 `item.meta as LubanFileMeta`。 | R6 |
| 新增跨组件共享状态 | 按职责与更新频率放到对应 Context（视图与面板、磁盘、标签、传输等分开），不要往一个大 Context 里继续堆字段。单文件承担多类职责且明显偏长时，先拆分再继续加功能。 | R7 |
| 预留后续里程碑的适配器协议 | 尚未实现的协议类型（如 P3 的 `transfers`、`archive`、`share`）标注 `@experimental` 说明正式实现前可能调整，或等对应里程碑开工再从包入口导出。 | R8 |

### 第 3 步：按需补充测试

- 常规交互、状态流转、命令可用性、错误去重和弹窗流程：在 `packages/luban-explorer/tests/` 补充 Vitest 单元测试。
- 涉及真实浏览器尺寸、滚动、焦点或跨组件主流程的新增交互（如框选、分栏横向自动滚动、标签模式下跨目录全选与删除）：在 `e2e/luban-*.mjs` 补充真实浏览器端到端测试（R10）。

### 第 4 步：提交前跑通全量校验

每次改动完成后，执行以下命令并确保全部通过：

```sh
pnpm build && pnpm typecheck && pnpm test && pnpm check:treeshake && pnpm exec biome check packages apps
```

若本次修改涉及视觉还原或样式调整，同时按 `.agents/skills/luban-visual-alignment-sop/SKILL.md` 做截图对比确认。

### 第 5 步：同步相关契约文档

- 改动对外 Props、`LubanExplorerAdapter` 协议或 `LubanFileMeta` 字段：同步更新 `docs/specs/LUBAN-EXPLORER-SPEC.md`。
- 新增命令或确实存在绕过命令表的例外调用：同步更新 `packages/luban-explorer/src/commands/README.md`。
- 阶段或里程碑任务进度只在 `docs/plans/` 中更新，不要在评审归档文档里勾选。
