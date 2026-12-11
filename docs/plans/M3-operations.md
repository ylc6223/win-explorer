# M3 实施计划：能操作

> **关联验收文档**：[docs/acceptance/M3-operations.md](../acceptance/M3-operations.md)  
> **关联路线图**：[docs/ROADMAP.md](../ROADMAP.md)  
> **执行方式**：分 4 批推进，每批完成后跑全量校验（`build` / `typecheck` / `test` / `biome`）并更新本清单进度。

## 第一批：核心引擎能力补齐（`packages/core`）
- [x] **1.1 权限与适配器能力联合判断**：在 `packages/core/src/actions/actions.ts` 中，结合 `capabilities` 与条目 `permissions`（`canRename` / `canDelete` / `canWrite`）决定重命名、删除、剪切、新建、粘贴是否可用。
- [x] **1.2 粘贴同名冲突策略**：在 `packages/core/src/core/store/operations.ts` 与 `clipboard.ts` 中支持可选的冲突处理策略（`replace` / `skip` / `rename`），默认行为保持向后兼容，不破坏现有单测。
- [x] **1.3 文件名合法性校验补充**：在 `packages/core/src/core/naming.ts` 补充 Windows 常见非法字符校验工具，方便界面层即时给出中文提示。
- [x] **1.4 批次校验与单测**：补充权限禁用与三种冲突策略的 Vitest 单测，跑通全量校验。

## 第二批：Win11 浮层控件封装（`packages/ui`）
- [x] **2.1 浮层挂载容器上下文**：新增 `packages/ui/src/components/win11/WinPortalContext.tsx`，让菜单和弹窗默认挂载到 `.we-root` 内部，保持浅/深色主题与样式隔离（严禁改动 `components/ui/`）。
- [x] **2.2 Win11 下拉菜单与右键菜单**：新增 `WinDropdownMenu.tsx` 与 `WinContextMenu.tsx`（含顶部横向快捷操作图标条、分组分割线、快捷键提示、二级子菜单与视口防溢出）。
- [x] **2.3 Win11 确认弹窗与容器内轻提示**：新增 `WinDialog.tsx` 与 `WinToast.tsx`，统一从 `packages/ui/src/components/win11/index.ts` 与 `packages/ui/src/index.ts` 导出。
- [x] **2.4 批次校验与单测**：补充浮层组件单测，跑通全量校验。

## 第三批：命令栏、右键菜单、原地改名与剪贴板闭环（`packages/file-explorer`）
- [x] **3.1 统一操作调度与弹窗/提示边界**：新增 `ExplorerOperationsContext.tsx`，集中处理新建（文件夹/文本文档）、改名、删除确认弹窗、复制/剪切/粘贴、跨目录同名冲突弹窗与容器内轻提示（内部拆清边界，M3 暂不新增对外 Props）。
- [x] **3.2 命令栏完整接入**：改造 `CommandBar.tsx`，接入新建下拉、剪切/复制/粘贴/重命名/删除（随状态自动禁用）、排序下拉、查看下拉。
- [x] **3.3 条目与空白处右键菜单**：新增 `ExplorerContextMenu.tsx`，实现条目右键（未选中先单选、多选保持选区）与空白处右键（含查看/排序/新建二级子菜单）。
- [x] **3.4 原地重命名与剪切视觉反馈**：新增 `InlineRenameInput.tsx`，在 `DetailsView` 与 `LargeIconsView` 中接入 `F2` 与慢速二次单击改名（文件默认只选中扩展名前的主干）、非法名称气泡提示、新建后自动进入改名、剪切条目半透明显示。
- [x] **3.5 编辑快捷键启用与单测**：在 `useExplorerKeyboard.ts` 中开启 `F2`、`Delete` / `Mod+Backspace`、`Ctrl/Cmd+C`、`Ctrl/Cmd+X`、`Ctrl/Cmd+V`、`Ctrl/Cmd+Shift+N`，编辑态或弹窗打开时不拦截按键；补充组件单元测试并跑通全量校验。

## 第四批：交互回归、视觉对齐与验收收尾
- [x] **4.1 交互对照清单与 Playwright E2E**：补充 `docs/specs/INTERACTION-CHECKLIST.md` M3 章节，新增 `e2e/m3-operations.mjs` 并接入 `pnpm test:e2e`。
- [x] **4.2 真组件对比页与视觉对齐**：在 `#/compare` 与视觉脚本中补齐 `08-new-menu`、`09-context-menu`、`dark-09-context-menu`、`10-rename` 场景，运行 `pnpm visual:audit --scope m3` 并修复偏差。
- [x] **4.3 终检与归档**：全量通过校验与验收清单，更新 `docs/acceptance/M3-operations.md` 与 `docs/ROADMAP.md`。
