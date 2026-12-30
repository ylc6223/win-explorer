# P2 实施计划：分栏视图、目录操作与属性权限

> **关联验收文档**：[docs/acceptance/P2-columns-actions-properties.md](../acceptance/P2-columns-actions-properties.md)  
> **关联路线图**：[docs/ROADMAP.md](../ROADMAP.md)  
> **关联规范**：[docs/specs/LUBAN-EXPLORER-SPEC.md](../specs/LUBAN-EXPLORER-SPEC.md)、[docs/specs/PRODUCT-FIGMA.md](../specs/PRODUCT-FIGMA.md)  
> **执行方式**：分 4 批推进，每批完成后跑全量校验（`build / typecheck / test / check:treeshake / biome`）并更新本清单进度。  
> **硬性约束**：严格保持 P1 不提前归档；仅扩展 `packages/luban-explorer` 与 `packages/ui/src/icons/luban/`、`packages/ui/src/components/luban/`（如需）；严禁修改 `packages/core/`、`packages/file-explorer/`、`packages/ui/src/components/ui/`、`packages/ui/src/components/win11/` 与 `reference/`；严禁引入 Win11 图标、Fluent 图标或 `--we-*` 变量。

---

## 第一批：P2 视觉基准与分栏视图（Miller Columns）（对应 P2-1）

- [x] **1.1 补齐 P2 Figma 1× 基准图与图标资产**：通过 Figma MCP 导出 `B06`、`E01`、`E02`、`E04`、`E05`、`F01`、`F02` 1× 基准图至 `docs/measurements/luban-figma/screenshots/` 并登记 `metrics.json`；导出 P2 所需的离线 SVG 图标（如扳手/属性、复制到/移动到、标签、颜色/色板、用户/用户组、新增/编辑/删除等）至 `packages/ui/src/icons/luban/`，同步更新 `LubanIcon.tsx` 与 `docs/specs/LUBAN-ASSETS-INVENTORY.md`。
- [x] **1.2 实现 `ColumnsView.tsx`**：在 `packages/luban-explorer/src/components/content/ColumnsView.tsx` 实现 Miller Columns 多列级联浏览，支持复用缓存与按需加载子目录、列间分隔线、选中路径高亮与目录右箭头指示、选中文件联动右侧预览面板、横向自动滚动、多选/右键菜单，以及方向键左右切列与上下移动。
- [x] **1.3 接入布局切换入口**：在 `CommandBar.tsx` 布局下拉、`ExplorerContextMenu.tsx` 空白右键布局子菜单与 `ExplorerContent.tsx` 中启用 `"columns"` 视图模式，保证切换视图时保留排序规则与选中状态。
- [x] **1.4 批次校验与进度同步**：补充 `packages/luban-explorer/tests/columns-view.test.tsx` 单元测试，跑通 `pnpm build && pnpm typecheck && pnpm test && pnpm check:treeshake && pnpm exec biome check packages apps` 并更新本清单。

## 第二批：复制到 / 移动到目录树弹窗与右键“打开方式”（对应 P2-2、P2-3）

- [x] **2.1 实现目标目录选择弹窗 `TransferTargetDialog.tsx`**：在 `packages/luban-explorer/src/components/dialogs/TransferTargetDialog.tsx` 实现支持 `copy` / `move` 双模式的目录树弹窗，含懒加载子目录与展开状态、目标目录高亮、左下角就地新建子目录、防自循环校验，并接入现有 `previewTransferConflicts` 与 `ConflictResolutionDialog`。
- [x] **2.2 扩展命令表与操作上下文**：在 `ExplorerOperationsContext.tsx` 与 `useCommandTable.ts` 中新增 `copyTo`、`moveTo`、`openWith`、`openProperties` 命令与弹窗请求状态。
- [x] **2.3 升级右键菜单 `ExplorerContextMenu.tsx`**：补齐顶部快捷操作条第 6 个属性（扳手）入口、新增“打开方式 >”动态子菜单（消费 `lubanAdapter.openWith`）、新增“复制到/移动到… >”二级子菜单（无写权限时禁用）。
- [x] **2.4 批次校验与进度同步**：补充复制/移动弹窗与打开方式子菜单单元测试，跑通全量校验并更新本清单。

## 第三批：右键文件打标与“所有标签”管理弹窗（对应 P2-4）

- [ ] **3.1 升级右键菜单标签子菜单**：在 `ExplorerContextMenu.tsx` 中新增“标签… >”多选子菜单（彩色圆点、勾选切换、“+ 新建标签”、“清空此文件标签”及主菜单已绑定标签圆点预览），调用 `lubanAdapter.tags.assign`。
- [ ] **3.2 侧栏入口与标签管理弹窗 `TagManagerDialog.tsx`**：在 `SidebarNav.tsx` / `TagList.tsx` 底部增加“所有标签”入口按钮；实现 `packages/luban-explorer/src/components/dialogs/TagManagerDialog.tsx`（`+ 新标签`、行内改名、色板选色、删除、非空/重名拦截与保存），保存后刷新侧栏标签与计数并同步当前标签筛选视图。
- [ ] **3.3 批次校验与进度同步**：补充打标与标签增删改单元测试，跑通全量校验并更新本清单。

## 第四批：文件属性弹窗（常规 / 权限）、Playground 接入与 P2 视觉对齐（对应 P2-5）

- [ ] **4.1 命令栏入口与属性弹窗骨架**：在 `CommandBar.tsx` 补齐属性（扳手）按钮；实现 `packages/luban-explorer/src/components/dialogs/PropertiesDialog.tsx`（`860 × 544` 左侧“常规 / 权限”双页签布局）。
- [ ] **4.2 实现“常规”页签**：展示大图标、可编辑文件名输入框（保存时触发重命名）、元信息表（类型、大小、包含直接子项统计、修改日期、创建时间、位置与一键复制路径），以及“只读”和“隐藏”复选框（接 `lubanAdapter.permissions.updateAttributes`）。
- [ ] **4.3 实现“权限”页签**：实现工具栏（新增、编辑、删除、高级选项、文件夹专属“应用到子文件夹及文件”）、全选/半选权限表格（支持排序）以及新增/编辑主体权限表单（接 `lubanAdapter.permissions.updateAcl`），无写能力时自动只读降级。
- [ ] **4.4 Playground 与视觉审计接入**：在 `LubanExplorerPage.tsx`、`LubanEmbedPage.tsx`、`LubanComparePage.tsx` 与 `compareMockData.ts` 接入 P2 Mock 能力（`openWith`、标签读写、权限读写与子目录树）；扩展 `scripts/measure/luban-visual-audit.mts` 支持 `--scope p2` 交互驱动截图并完成 P2 视觉对齐自检。
- [ ] **4.5 全量校验与验收准备**：补充属性与权限单元测试，跑通 `pnpm build && pnpm typecheck && pnpm test && pnpm check:treeshake && pnpm exec biome check packages apps` 与 `pnpm visual:audit:luban --scope p2`，同步更新 `docs/acceptance/P2-columns-actions-properties.md` 等待用户确认。
