# M1 实施计划：能浏览（基础浏览、导航与视图切换）

> **状态**：已完成（归档，不再追加新需求）  
> **关联验收文档**：[docs/acceptance/M1-browsing.md](../acceptance/M1-browsing.md)  
> **关联路线图**：[docs/ROADMAP.md](../ROADMAP.md)  
> **执行方式**：分 4 批推进，每批开工前对齐关键细节，每批完成后跑全量校验并同步勾选本清单与验收文档。

---

## 第一批：对外 API 草案 + 详细信息视图（M1-7 + M1-1）

- [x] **1.1 输出对外 API 草案**：新建 `docs/specs/API-DRAFT.md`，明确 `<FileExplorer />` 后续对外暴露的参数、视图模式受控/非受控约定、路径与选中回调 + Ref 契约及扩展点命名。
- [x] **1.2 补充实例级视图模式状态**：在 `FinderContext.tsx`（后续已按职责拆分为 `context/` 下的 `FinderStoreContext.tsx`、`ExplorerViewContext.tsx` 与 `FinderProvider.tsx`）和 `FileExplorer` 中增加按实例隔离的 `viewMode` / `defaultViewMode` / `onViewModeChange`（默认 `"details"`）。
- [x] **1.3 安装表格依赖**：为 `packages/file-explorer` 安装 `@tanstack/react-table`（`^9.3.1`，并按 v9 内置 Skill 使用 `useTable` + `tableFeatures`）。
- [x] **1.4 编写中文格式化工具**：新建 `packages/file-explorer/src/components/content/formatters.ts`，统一处理修改日期、中文类型名、文件大小（目录留空）。
- [x] **1.5 实现详细信息视图**：新建 `packages/file-explorer/src/components/content/DetailsView.tsx`，基于 `@tanstack/react-table` v9 + 面向虚拟滚动的原生语义 `<table>` + CSS Grid 结构：
  - 展示名称、修改日期、类型、大小四列，列宽消费 `explorer.css` 令牌（`272 / 144 / 120 / 80 px`）
  - 名称列渲染 `16px` `<FileIcon />` + 文件名，超长单行省略并保留 `title` 完整提示
  - 表头垂直滚动时吸顶（sticky）；常规/紧凑密度切换时行高响应 `28px / 21px`
  - 点击列头切换升序/降序并显示排序箭头，桥接 `core` 的 `sort` / `setSort`
- [x] **1.6 接入默认内容区**：新建 `packages/file-explorer/src/components/content/ExplorerContent.tsx`，使 `ExplorerLayout` 在未传入 `children` 时默认渲染内置视图。
- [x] **1.7 批次校验与进度同步**：补充单元测试，跑通 `build / typecheck / test / biome`，勾选 `M1-browsing.md` 中 M1-7 与 M1-1。

---

## 第二批：大图标视图 + 双击交互 + 状态栏切换（M1-2 + M1-3 + M1-5）

- [x] **2.1 实现大图标视图**：新建 `packages/file-explorer/src/components/content/LargeIconsView.tsx`，消费 `--we-explorer-large-*` 令牌，居中展示 `64px` 图标与自动换行的长文件名，复用同一份排序结果，适配浅/深色悬停态。
- [x] **2.2 实现双击交互**：在详细信息视图和大图标视图统一绑定双击事件——文件夹调用 `navigate(item.path)` 进入，普通文件调用 `onOpenFile(item)`。
- [x] **2.3 绑定状态栏视图切换**：修改 `StatusBar.tsx`，将右下角“详细信息 / 大图标”按钮绑定到当前实例的 `viewMode` 与 `setViewMode`，正确切换 `variant="selected"` 与 `aria-pressed`。
- [x] **2.4 批次校验与进度同步**：补充双实例隔离与视图切换测试，跑通全量校验，勾选 M1-2、M1-3、M1-5。

---

## 第三批：顶部导航栏 + 边界状态（M1-4 + M1-6）

- [x] **3.1 实现导航按钮交互**：修改 `NavigationBar.tsx`，绑定后退、前进、上一级、刷新按钮的点击事件与禁用态（`selectCanGoBack` / `selectCanGoForward` / `selectCanGoUp`）。
- [x] **3.2 实现面包屑点击跳转**：将面包屑分段改为基于 `WinButton`（后续升级为 `WinBreadcrumb`）的可交互按钮，点击上级目录直接跳转并写入历史，点击当前目录不重复压栈；深路径下前段优先收缩截断且搜索框固定 `we:shrink-0`，避免撑破布局或挤压搜索框。
- [x] **3.3 补齐列表边界状态**：完善 `DetailsView.tsx` 与 `ExplorerContent.tsx`：
  - 空目录：详细信息视图保留四列表头，表头下方全宽居中显示“此文件夹为空。”（对齐 `15-empty.png` / `15-empty.json`）；大图标视图顶部居中显示“此文件夹为空。”
  - 加载中：首次无缓存时显示“正在加载...”，刷新已有数据不闪烁；连续刷新取消旧请求，快速跨目录切换按路径隔离缓存不串数据
  - 出错重试：展示可读错误提示与 `WinButton` “重试”按钮（触发 `refresh()`）
- [x] **3.4 批次校验与进度同步**：在 `FileExplorer.test.tsx` 补充 5 组第三批测试，跑通全量 `build / typecheck / test / biome`，勾选 M1-4、M1-6。

---

## 第四批：Playground 联调 + 真组件对比页 + 视觉对齐回归

- [x] **4.1 完善 Playground 演示页**：修改 `apps/playground/src/pages/ExplorerPage.tsx`，接入 `onOpenFile` 回显提示，便于手动验证双击文件与目录浏览。
- [x] **4.2 新建真组件对比页（保留旧版备份）**：保留 `#/measure` 与 `FixtureContent.tsx` 作为旧版备份；新增 `apps/playground/src/pages/ComparePage.tsx`（`#/compare`），直接渲染内置 `<FileExplorer viewMode={...} />`，支持左右分栏 / 叠图双模式、自适应同屏缩放及可选 40px 系统标签栏占位对齐。
- [x] **4.3 自动化视觉检查与首轮校准**：新增 `scripts/measure/visual-audit.mts`（`pnpm visual:audit --scope m1`）自动输出三联图与区域差异报告，已完成 `01-details`、`compact-01-details`、`dark-01-details`、`04-large-icons`、`15-empty` 首轮视觉对齐（修复深色表头惨白、浅色表头按钮边框、大图标尺寸、浅深色底色块及搜索框位置）。
- [x] **4.4 里程碑最终收尾归档**：跑完所有工程校验，更新 `docs/acceptance/M1-browsing.md` 验收结论与 `docs/ROADMAP.md` 进度并归档。
