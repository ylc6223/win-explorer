# P1 实施计划：产品版骨架、核心浏览与基础操作

> **关联验收文档**：[docs/acceptance/P1-foundation-browsing.md](../acceptance/P1-foundation-browsing.md)  
> **关联路线图**：[docs/ROADMAP.md](../ROADMAP.md)  
> **关联规范**：[docs/specs/LUBAN-EXPLORER-SPEC.md](../specs/LUBAN-EXPLORER-SPEC.md)  
> **执行方式**：分 4 批推进，每批完成后跑全量校验（`build / typecheck / test / biome`）并更新本清单进度。  
> **硬性约束**：LUBAN 风格控件与主题样式放在 `packages/ui/src/components/luban/` 与 `src/styles/luban/`（与 `win11/` 同级，不动任何 Win11 代码），通过 `@win-explorer/ui/luban` 独立导出；`packages/luban-explorer` 与 `packages/file-explorer` 对称，只消费 `@win-explorer/core` 和 `@win-explorer/ui/luban`，严禁 `import` `packages/file-explorer`、`@win-explorer/ui` 主入口、`@win-explorer/ui/shadcn` 或 `radix-ui`；不修改 `packages/core` 添加产品专有业务；不建设 `#/compare` 叠图或像素基准图对比。

---

## 第一批：包骨架初始化、主题变量与基础控件封装（对应 P1-1）

- [x] **1.1 初始化 `packages/luban-explorer` 工程骨架**：创建 `package.json`、`tsconfig.json`、`tsup.config.ts`、`vitest.config.ts`、纯导出入口 `src/index.ts`、主组件装配 `src/LubanFileExplorer.tsx` 及 `scripts/link-ui-styles.mjs`（构建后自动引用 `@win-explorer/ui/luban.css`）。
- [x] **1.2 按领域拆分 LUBAN 协议类型**：在 `packages/luban-explorer/src/types/` 下拆分为 `meta.ts`（`LubanFileMeta` 等）、`adapter.ts`（`LubanExplorerAdapter` 等）、`explorer.ts`（视图/布局/主按钮/Props）和聚合出口 `index.ts`。
- [x] **1.3 新增独立 LUBAN 主题样式**：在 `packages/ui/src/styles/luban/`（与 `win11/` 同级）中新增 `tokens-theme.css`（`@theme inline` 映射）与 `theme.css`（`.le-root` 作用域、独立 `le:` 前缀、57 个 `--luban-*` 变量与 5 组文字样式）；`packages/luban-explorer/src/styles/explorer.css` 仅扫描自身源码并复用 `@win-explorer/ui/luban-tokens-theme.css`。
- [x] **1.4 在 `packages/ui` 新增与 `win11/` 同级的 LUBAN 基础控件**：在 `packages/ui/src/components/luban/` 中封装 `LubanButton`、`LubanSplitButton`、`LubanInput`、`LubanDropdownMenu`、`LubanContextMenu`、`LubanDialog`、`LubanCheckbox`、`LubanSwitch`、`LubanTooltip`、`LubanToast` 及 `LubanPortalContext`，通过 `src/luban.ts`（`@win-explorer/ui/luban`）独立导出。
- [x] **1.5 批次校验与进度同步**：补充 `packages/ui/tests/luban*.test.*` 与 `packages/luban-explorer/tests/` 的功能和边界测试，跑通 `pnpm build`、`pnpm typecheck`、`pnpm test`、`pnpm exec biome check packages apps` 与 `pnpm check:treeshake`。

## 第二批：双模式布局壳、侧边栏、路径栏、搜索与命令栏（对应 P1-2 ~ P1-4）

- [x] **2.1 拷贝并适配上下文与基础 Hooks**：将 `packages/file-explorer` 的 `context/`（`FinderStoreContext`、`FinderProvider`、`ExplorerViewContext`、`ExplorerOperationsContext`、`ExplorerEventsContext`）和 `hooks/useSidebarResize.ts`、`hooks/useExplorerActive.ts` 复制到新包对应目录，改为使用新包的类型、控件与 `.le-root` / `le:` 类名；在视图状态中扩展 `showHidden`、`sidebarOpen`、`previewOpen`、`activeTagId` 和五种视图模式。
- [x] **2.2 实现双模式布局框架 `LubanExplorerLayout.tsx`**：支持 `layoutMode="window"`（显示标题栏 `title-bar/`，默认展开侧边栏）与 `layoutMode="embedded"`（隐藏标题栏，默认收起侧边栏）；支持左侧栏拖拽调整宽度与双击复位。
- [x] **2.3 实现左侧边栏 `sidebar/`**：完成可折叠的“磁盘空间”卡片分组（盘符名称、已用/总容量进度条、选中态与点击跳转）和“标签”分组（五色标签圆点、计数、点击筛选与取消筛选），缺失对应 `lubanAdapter` 能力时自动隐藏。
- [x] **2.4 实现顶部导航栏 `navigation/`**：完成后退、前进、上一级、刷新按钮、可点击的分段面包屑路径栏（点空白切换编辑态、`Enter` 跳转、`Esc` 取消）以及搜索框（支持搜索等待、空结果与清空）。
- [x] **2.5 实现产品命令栏 `command-bar/`**：左侧侧栏折叠开关、“新建文件夹”分裂按钮、可配置的 `primaryAction` 主按钮槽位（不写死业务文案）、剪切/复制/粘贴/重命名/删除编辑组、“操作”（含显示隐藏文件开关）/“排序”/“布局”三个下拉菜单，以及最右侧预览面板开关。
- [x] **2.6 批次校验与进度同步**：补充侧栏筛选、隐藏文件过滤、双模式默认展开状态的单元测试，跑通 `build / typecheck / test / biome`。

## 第三批：五种内容视图与右侧预览详情面板（对应 P1-5 ~ P1-6）

- [x] **3.1 实现列表辅助模块**：拷贝并适配 `selectionHelpers.ts` 和 `formatters.ts` 到 `src/components/content/`，支持产品稿的中文日期、文件大小与目录大小格式化。
- [x] **3.2 实现图标与列表视图**：完成 `LargeIconsView`（大图标）、`MediumIconsView`（中图标）、`SmallIconsView`（小图标）和 `ListView`（列表）组件，统一处理选中胶囊态、剪切半透明态、悬停反馈和文件名换行/省略。
- [x] **3.3 实现详细信息视图 `DetailsView.tsx`**：基于 `@tanstack/react-table` 渲染名称、修改日期、类型、大小四列，支持斑马纹、点击表头排序及箭头指示、吸顶表头，并与其余四种视图共享排序规则和选中状态。
- [x] **3.4 实现内容容器 `ExplorerContent.tsx` 与底部状态栏 `StatusBar.tsx`**：处理加载中、空目录、出错重试三种状态；状态栏显示项目总数（及加载提示）。
- [x] **3.5 实现右侧预览与详情面板 `preview-pane/PreviewPane.tsx`**：支持空选提示、图片/缩略图大图预览或文件类型图标展示，读取标准字段与 `FileItem.meta`（分辨率、创建/修改时间、位置、自定义 `previewDetails`），跳过空值。
- [x] **3.6 批次校验与进度同步**：补充五种视图切换保留排序与选中、预览面板元信息渲染的单元测试，跑通 `build / typecheck / test / biome`。

## 第四批：核心交互、基础文件操作与 Playground 双场景接入（对应 P1-7）

- [x] **4.1 拷贝并适配交互 Hooks**：将 `packages/file-explorer` 的 `hooks/useExplorerKeyboard.ts`、`hooks/useMarqueeSelection.ts`、`hooks/useSlowRenameClick.ts` 复制到新包 `src/hooks/`，适配五种视图的容器选择器与键盘移动逻辑，确保快捷键仅在组件获焦时生效。
- [x] **4.2 实现基础菜单、重命名与弹窗**：完成 `InlineRenameInput`（默认选中主干不含扩展名、非法名与重名校验）、`ExplorerContextMenu`（条目与空白处两套 LUBAN 风格右键菜单，含防溢出）、`DeleteConfirmDialog`、`ConflictResolutionDialog` 和 `LubanToast` 轻提示。
- [x] **4.3 导出主组件 `<LubanFileExplorer />`**：在 `src/index.tsx` 完善对外导出（主组件、Props 类型与扩展协议类型），不暴露内部 Store Hook。
- [x] **4.4 在 Playground 接入独立窗口与内嵌演示页**：新增 `apps/playground/src/pages/LubanExplorerPage.tsx`（`#/luban-explorer`，含 Mock 磁盘/标签/隐藏文件/分辨率数据、`primaryAction` 演示“WebApp Pro”及双实例隔离测试区域）和 `apps/playground/src/pages/LubanEmbedPage.tsx`（`#/luban-embed`，模拟“调度系统——文件管理”内嵌框架），并在 `apps/playground/src/routes.ts` 注册入口。
- [x] **4.5 全量校验与 P1 验收准备**：补充关键交互单元测试，完整跑通 `pnpm build`、`pnpm typecheck`、`pnpm test`、`pnpm exec biome check packages apps`，逐项自查 `docs/acceptance/P1-foundation-browsing.md` 与 Figma A/B/C/D/I 分区后交由用户确认验收。
