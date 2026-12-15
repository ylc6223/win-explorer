# M4 实施计划：导航完整（左侧目录树、地址栏编辑、面包屑下拉、搜索与窄屏适配）

> **关联验收文档**：[docs/acceptance/M4-navigation.md](../acceptance/M4-navigation.md)  
> **关联路线图**：[docs/ROADMAP.md](../ROADMAP.md)  
> **执行方式**：分 4 批推进，每批完成后跑全量校验（`pnpm build`、`pnpm typecheck`、`pnpm test`、`pnpm exec biome check packages apps`）并更新本清单进度。

---

## 已确认的设计边界（开工前定稿）

1. **左侧目录树起点**：自定义快捷入口（`sidebarItems`）属于 M5；M4 先将 `SidebarNav` 改为以当前 `adapter` 根目录 `/`（「此电脑」）为起点的真实多级目录树，首次挂载自动展开根目录并列出顶层文件夹。
2. **地址栏输错路径不破坏当前视图**：地址栏编辑态按 `Enter` 提交路径时，先校验目标目录是否存在；存在才调用 `navigate` 跳转并退回面包屑，不存在则**保留输入内容与焦点**方便直接修改，同时弹出容器内轻提示报错；按 `Esc` 或失焦恢复面包屑。
3. **搜索完全由外部 `adapter.search` 提供，不做内置兜底**：不假设、不降级本地过滤。当 `capabilities.search === true` 时搜索框可用并调用 `store.setQuery` 走外部 `adapter.search`；当 `capabilities.search === false` 时搜索框直接禁用置灰并提示当前数据源不支持搜索，`Ctrl/Cmd+F` 也不激活搜索框。
4. **保持 `packages/core` 上游稳定**：`core` 已具备 `expandedPaths` / `expand` / `collapse`、`search`、`loadDirectory`、`selectChildren`、`selectBreadcrumbs` 等完整能力，本里程碑以消费现有接口为主，除非遇到确切缺陷，不随意改动 `core` 上游逻辑；严格遵守三层 UI 分层，`packages/ui/src/components/ui/` 零修改。

---

## 第一批：左侧多级目录树与侧栏拖拽调宽（`packages/file-explorer`、`packages/ui`）

- [x] **1.1 补齐目录树视觉变量与样式**：
  - 核对 `docs/measurements/explorer-24h2/metrics.json` 与 `05-navpane-deep`、`dark-05-navpane-deep`、`compact-05-navpane-deep` 实测尺寸，复用 `packages/file-explorer/src/styles/explorer.css` 中已有令牌（`--we-explorer-nav-pane-width: 154px`、`--we-explorer-nav-pane-row-height: 32px / 24px`、`--we-explorer-nav-pane-level-indent: 8px`、`--we-explorer-nav-pane-icon-inset: 32px / 24px`、`--we-explorer-nav-pane-icon-text-gap: 6px`）；
  - 按实测基准采用通栏直角选中/悬停底色（无左侧蓝色竖条、常规字重，复用 `--we-explorer-item-selected-bg` / `--we-explorer-item-hover-bg`），并补充侧栏拖拽分隔线（默认透明、悬停/拖动时高亮 `--we-border-control-strong` / `--we-accent`）所需样式。
- [x] **1.2 改造 `SidebarNav.tsx` 为真实多级目录树**：
  - 拆出目录树节点子组件（如 `packages/file-explorer/src/components/sidebar/SidebarTreeNode.tsx`），配合 `SidebarNav.tsx` 使用标准 ARIA `role="tree"` / `role="treeitem"` / `aria-expanded` / `aria-selected`；
  - 节点数据源直接订阅 `store` 的 `expandedPaths` 与 `cache.directories[path]`，按 `foldersFirst` / 名称排序过滤出 `kind === "directory"` 的子文件夹；
  - **展开/折叠箭头逻辑**：
    - 根目录 `/` 与满足 `item.hasChildren !== false`（未加载前或加载后确认有子文件夹）的节点显示 `ChevronRightRegular` / `ChevronDownRegular` 箭头；已加载且确认无子文件夹时隐藏箭头但保留对齐占位；
    - 点击箭头（`stopPropagation`）调用 `store.expand(path)` 或 `store.collapse(path)`，懒加载子目录且不改变 `currentPath`；
  - **点击跳转与自动定位**：
    - 点击目录行调用 `store.navigate(path)`；
    - 在 `SidebarNav` 内监听 `currentPath` 变化，计算所有祖先路径（如 `/Documents/Reports` → `/`、`/Documents`），自动将未展开的祖先加入 `expandedPaths` 并懒加载，确保主视图进深层目录、前进/后退或地址栏跳转时左侧树始终展开并高亮当前节点（自动 `scrollIntoView({ block: "nearest" })`）。
- [x] **1.3 实现侧栏右边缘拖拽调宽**：
  - 新建 `packages/file-explorer/src/hooks/useSidebarResize.ts`（或在 `ExplorerLayout.tsx` 内管理实例级 `sidebarWidth` 状态，默认读取 `--we-explorer-nav-pane-width` 即 `154px`）；
  - 在 `ExplorerLayout.tsx` 中侧栏与 `<main>` 之间渲染可拖拽分隔句柄（`role="separator"`、`aria-orientation="vertical"`、宽 `4px` 负边距叠加在边框上不额外占位，`cursor: col-resize`）；
  - 使用 `pointerdown` + `setPointerCapture` / `window` 指针监听实时计算宽度，约束范围 `minWidth = 120px`、`maxWidth = min(420px, 容器宽度 * 0.5)`，拖动中给根容器挂 `select-none` 防止误选文字，双击分隔线恢复默认 `154px`。
- [x] **1.4 批次校验与单测**：
  - 在 `packages/file-explorer/src/__tests__/` 新增目录树与侧栏调宽单元测试（覆盖根目录默认展开、点击箭头懒加载且不改当前路径、点击行跳转、深层导航自动展开祖先节点、无子文件夹隐藏箭头、拖拽调宽与最小/最大边界限制）；
  - 跑通 `pnpm build`、`pnpm typecheck`、`pnpm test`、`pnpm exec biome check packages apps`。

---

## 第二批：地址栏编辑态与面包屑 `>` / `...` 下拉（`packages/ui`、`packages/file-explorer`）

- [x] **2.1 增强 `WinBreadcrumb.tsx` 支持空白区点击与箭头激活态**：
  - 在 `packages/ui/src/components/win11/WinBreadcrumb.tsx` 增加两个可选 Props（保持向后兼容）：
    - `onBackgroundClick?: () => void`：点击面包屑右侧空白区域（非按钮、非分隔箭头）时触发，供上层切入地址栏编辑态；
    - `renderSeparator?: (item: WinBreadcrumbItem, index: number) => React.ReactNode` 或 `activeSeparatorId?: string`：方便上层直接用 `WinDropdownMenuTrigger` 包裹 `>` 箭头与 `...` 溢出按钮，保持 Radix 菜单的定位、键盘导航与焦点管理。
  - 在 `packages/ui` 补充 `WinBreadcrumb` 单测。
- [x] **2.2 实现地址栏编辑态与路径校验**：
  - 在 `packages/file-explorer/src/components/navigation/` 新增 `AddressBar.tsx`（从 `NavigationBar.tsx` 拆出，保持单文件职责清晰）：
    - **进入编辑态**：点击面包屑空白处，或通过快捷键 `Alt+D` / `Ctrl+L`（macOS 兼容 `Cmd+L`）触发；渲染 `WinInput`（带文件夹前缀图标、对齐 `06-address-edit.png` 的焦点边框与高度），挂载后自动 `focus()` + `select()` 全选当前路径；
    - **路径规范化与提交**：按 `Enter` 后去除首尾空格、将 `\` 转为 `/` 并调用 `normalizePath`；若等于 `currentPath` 直接退回面包屑；否则先校验目标路径是否为有效目录（优先查缓存中已知目录，未缓存时优先 `adapter.stat`，若适配器未实现 `stat` 则调用 `adapter.list(targetPath)` 验证），确认有效后再 `store.navigate(targetPath)` 并退出编辑；
    - **失败处理**：目标不存在、目标为文件而非目录或校验报错时，保留输入框文本与焦点，调用 `operations.showToast("找不到路径“...”，请检查拼写后重试", "error")`；
    - **取消编辑**：按 `Esc` 立即恢复面包屑并把焦点还给主内容区；输入框失焦（`onBlur`）时退回面包屑。
- [x] **2.3 实现面包屑 `>` 子目录与 `...` 溢出下拉菜单**：
  - 在 `AddressBar.tsx` 中，为每个面包屑节点后的 `>` 箭头接入 `WinDropdownMenu`（点击触发，展开时箭头旋转或高亮）：
    - 菜单打开时检查该路径是否已缓存，未缓存则调用 `store.loadDirectory(item.id)` 懒加载（加载中显示「正在加载...」）；
    - 仅列出 `kind === "directory"` 的子文件夹（按名称排序）；若子文件夹正好位于当前 `currentPath` 的路径链上，文字加粗高亮；点击任意子文件夹立即 `store.navigate(child.path)`；无子文件夹时显示禁用态「此文件夹为空」；
  - 为 `...` 溢出折叠按钮接入 `WinDropdownMenu`，列出所有被折叠的上级路径（含图标），点击直接跳转。
- [x] **2.4 接入地址栏与搜索快捷键**：
  - 在 `ExplorerLayout.tsx`（组件根容器级 `onKeyDown`，而非仅内容区，保证焦点在侧栏或按钮上也能用，且严格按实例隔离不监听全局 `window`）监听 `Alt+D` / `Mod+L` 触发地址栏进入编辑态；
  - 确认 `useExplorerKeyboard.ts` 的 `isEditableTarget` 正确放行地址栏输入框的所有按键。
- [x] **2.5 批次校验与单测**：
  - 补充单元测试覆盖：点击空白区/`Alt+D`/`Ctrl+L` 进编辑态、全选文本、合法路径跳转、反斜杠规范化、无效路径保留输入并弹提示、`Esc`/失焦退出、点击 `>` 懒加载子文件夹并加粗当前分支、点击 `...` 跳转上级；
  - 跑通 `pnpm build`、`pnpm typecheck`、`pnpm test`、`pnpm exec biome check packages apps`。

---

## 第三批：外部驱动搜索框与窄屏自适应（`packages/file-explorer`）

- [x] **3.1 将搜索框改造为外部能力驱动（零本地兜底）**：
  - 在 `packages/file-explorer/src/components/navigation/SearchBox.tsx` 拆出搜索框组件并接入 `NavigationBar.tsx`：
    - 订阅 `capabilities.search` 与 `store.search`（`query` / `status` / `error`）；
    - 当 `capabilities.search === false` 时，渲染 `disabled` 的 `WinInput`（`placeholder="当前数据源不支持搜索"`，不显示清空按钮，不可输入），`Ctrl/Cmd+F` 不激活；
    - 当 `capabilities.search === true` 时，输入变化同步调用 `store.setQuery(value)`（走 `core` 防抖与 `AbortController` 调用外部 `adapter.search`）；有输入内容时右侧图标切换为可点击的清空按钮（`DismissRegular`），点击或按 `Esc` 调用 `store.clearSearch()` 并把焦点交回主内容区；
    - 在组件根容器支持 `Ctrl/Cmd+F`（仅当 `capabilities.search === true` 时 `preventDefault()` 并聚焦全选搜索框）；
    - 切换目录时由 `core` 自动清空搜索，输入框同步清空。
- [x] **3.2 在 `ExplorerContent.tsx` 与 `StatusBar.tsx` 适配搜索态展示**：
  - `ExplorerContent.tsx`：当 `search.query` 非空且 `capabilities.search === true` 时：
    - `search.status === "searching"` 且当前无结果时显示「正在搜索...」；
    - `search.status === "error"` 时弹出容器内轻提示报错并保留原目录列表；
    - `search.status === "done"` 且结果为空时，在详细信息视图（保留表头）与大图标视图均显示「没有与搜索条件匹配的项。」；
  - `StatusBar.tsx`：搜索进行中显示「正在搜索...」，搜索完成后正常显示匹配项目数（`N 个项目`）及选中统计。
- [x] **3.3 实现 `CommandBar.tsx` 窄容器溢出收纳到 `...`**：
  - 在 `packages/file-explorer/src/components/command-bar/CommandBar.tsx` 使用 `ResizeObserver` 监听工具栏容器可用宽度；
  - 为命令栏各操作项建立声明式配置与实测宽度映射（新建 `85px`、剪切/复制/粘贴/重命名/删除各 `40px`、排序 `85px`、查看 `85px`、分割线与间距、右侧 `...` 溢出按钮 `48px`）；
  - 当可用宽度放不下全部按钮时，按 Win11 习惯从右往左优先收纳（顺序：查看 → 排序 → 删除 → 重命名 → 粘贴 → 复制 → 剪切），保留放得下的按钮直接显示，其余自动进入 `...` 的 `WinDropdownMenu`（包含子菜单：排序字段/方向、查看模式，以及剪切/复制/粘贴/重命名/删除并同步禁用态）；容器重新拉宽时自动还原；
  - 保持宽屏下 `...` 按钮占位与 `01-details.png` 一致（或无溢出项时隐藏/按基准对齐，需在第四批对照 `01-details.png` 与 `13-narrow.png` 核验）。
- [x] **3.4 窄容器导航栏宽度自适应**：
  - 核对 `explorer.css` 中 `.we-explorer-search` 的 `clamp(132px, ..., 306px)` 容器查询规则与 `NavigationBar.tsx` 中 `WinBreadcrumb` 的 `min-w` 约束，确保容器宽 `700px`（`13-narrow.png`）乃至更窄（如 `500px`）时不出现横向溢出、按钮挤压或文字重叠。
- [x] **3.5 批次校验与单测**：
  - 补充单元测试覆盖：支持 `search` 适配器防抖搜索、无结果/搜索中/出错展示、清空与 `Esc`、`Ctrl/Cmd+F` 聚焦、无 `search` 能力适配器搜索框禁用、命令栏在窄宽度下溢出到 `...` 且菜单内操作可正常触发；
  - 跑通 `pnpm build`、`pnpm typecheck`、`pnpm test`、`pnpm exec biome check packages apps`。

---

## 第四批：交互回归、视觉对齐与验收收尾

- [x] **4.1 补充交互对照清单与 Playwright E2E**：
  - 更新 [docs/specs/INTERACTION-CHECKLIST.md](../specs/INTERACTION-CHECKLIST.md) 新增 M4（目录树、侧栏调宽、地址栏编辑、面包屑下拉、外部搜索、窄屏溢出）章节；
  - 新增 `e2e/m4-navigation.mjs` 并接入根 `package.json` 的 `pnpm test:e2e`，全量跑通 M2 + M3 + M4 共 16 条端到端用例（同步修复 `WinDropdownMenuSubContent` 缺少 Portal 导致二级下拉子菜单在窄容器下无法点击的问题）。
- [x] **4.2 真组件对比页与 6 张基准截图视觉对齐**：
  - 在 `apps/playground/src/pages/ComparePage.tsx` 与 `scripts/measure/visual-audit.mts` 中完成 M4 对比场景：
    - `05-navpane-deep.png`（2.17%）、`dark-05-navpane-deep.png`（1.95%）、`compact-05-navpane-deep.png`（2.05%）
    - `06-address-edit.png`（2.22%）
    - `07-breadcrumb-dropdown.png`（2.03%）
    - `13-narrow.png`（4.21%）
  - 运行 `pnpm visual:audit --scope m4` 生成三联对比图与区域差异报告并逐图复核，无 A 类客观视觉缺陷；复跑 `--scope m1`、`--scope m2`、`--scope m3` 确认零回归。
- [x] **4.3 工程终检与里程碑归档**：
  - 完整跑通 `pnpm -r run build`、`pnpm -r run typecheck`、`pnpm -r run test`、`pnpm exec biome check packages apps e2e`、`pnpm test:e2e`；
  - 逐项核对并勾选 [docs/acceptance/M4-navigation.md](../acceptance/M4-navigation.md)，填写验收结论；
  - 更新 [docs/ROADMAP.md](../ROADMAP.md) 将 M4 状态改为「已完成」并勾选 `P1-1`、`P1-2`，冻结本计划文档。
