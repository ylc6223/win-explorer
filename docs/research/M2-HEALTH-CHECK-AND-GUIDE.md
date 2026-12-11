# M2 整体导读与质量检查报告

> **审查范围**：自 M1 归档（`2531bfa`）至审查时的提交 `6a0a366`，共 19 次提交、71 个变更文件。本次为**只读架构与质量审查**，未修改任何业务源码。

> **后续修正（`371d5a9`）**：复查发现，在 A 盘改名期间切到 B 盘，A 盘的操作完成时可能改写 B 盘的选区和焦点。该问题已修复，并有跨盘同名文件的回归测试。同一提交将输入框判断移入 `file-explorer`，移除了 core 的 `isEditableTarget` 导出。

本文通过通读 M2 阶段新增与修改的源码、测试和构建产物，回答三个问题：

1. **M2 到底做了什么？相比 M1 多了哪些模块，它们是怎么配合运转的？**
2. **代码边界有没有跑偏？有没有需要立刻修正的隐患，M1 遗留的 5 项黄灯现在是什么状态？**
3. **怎么花最少时间读懂 M2 新增代码，以及进入 M3（编辑操作与右键菜单）前应该先注意什么？**

---

## 一、先说总体结论

**大方向依然稳健，本次审查未发现阻断进入 M3 的红灯问题。** M2 完整实现了 Windows 11 风格的鼠标点选、项目复选框、空白处拖拽框选、键盘导航与状态栏选中统计，并首次补齐了 Playwright 端到端测试与交互对照清单；同时在 M1 与 M2 之间，顺带在 `@win-explorer/ui` 整理出了一套通用的 Windows 11 桌面窗口框架（`WinWindowFrame` + `useWindowDrag`）供 Playground 展示使用，没有污染 `<FileExplorer />` 本体。

审查中识别出 **5 项值得关注的黄灯问题**（均不阻塞日常运行，其中 2 项可在进入 M3 前顺手清理，其余按 M3 / M6 计划消化）。

最新工程校验基准（审查时实测全绿）：

- **依赖方向严格单向**：`packages/core` 中 `react` 引用为 `0`；`packages/ui` 中无任何 `FileExplorer` 业务代码依赖；`packages/ui/src/components/ui/` 只读基础组件层在 M2 期间 **0 修改**。
- **工程校验全绿**：
  - 单元测试：26 个测试文件 / **217 条用例全部通过**（`core` 16 文件 157 条、`ui` 6 文件 22 条、`file-explorer` 4 文件 38 条），较 M1 增加 34 条；
  - 端到端测试：新增 [e2e/m2-selection.mjs](../../e2e/m2-selection.mjs)（`pnpm test:e2e`），覆盖 6 组真实浏览器选择与键盘交互场景；
  - 类型检查：4 个 workspace 项目 `tsc --noEmit` 全部通过；
  - 代码规范：Biome 检查 191 个文件无报错。
- **按需裁剪实测通过（`pnpm run check:treeshake`）**：
  - 只导入 `WinButton`：压缩产物保持 **36.9 KB**（与 M1 持平，新增的 `WinWindowFrame`、`useWindowDrag`、`WinCheckbox` 均已被自动裁除）；
  - 只导入 `FileExplorer`：压缩产物从 M1 的 **170.2 KB 升至 202.4 KB（+32.2 KB）**，增量为接入 `WinCheckbox` 引入的 `@radix-ui/react-checkbox` 与 `lucide-react`，未混入任何无关重型依赖。

---

## 二、M2 到底做了什么：改动盘点与运转过程

M1 结束时，`<FileExplorer />` 只支持“看目录、点进去、切视图”。M2 在此基础上补齐了**“选中与键盘操控”**，另外在 M1 到 M2 之间还做了一次 Playground 演示窗口升级。

按所在包拆开，全部改动归为 4 块：

1. **`packages/core`（状态机与统计引擎）**
   - 在 [state.ts](../../packages/core/src/core/store/state.ts#L74-L78) 新增 `anchorPath`（`Shift` 连选起点）和 `focusedPath`（当前键盘焦点项），与 `selectedPaths` 独立维护，切目录或刷新缓存时自动清理失效路径。
   - 在 [selection.ts](../../packages/core/src/core/store/selection.ts) 补齐 5 个核心动作：`selectSingle`、`toggleSelection`、`selectRange`（支持 `Shift` 替换与 `Ctrl+Shift` 追加）、`setFocusedPath`（`Ctrl+方向键` 只移焦点不改选中）、`selectAll` / `clearSelection`。
   - 在 [selectors.ts](../../packages/core/src/core/selectors.ts#L87-L137) 新增带引用缓存的 `selectSelectionSummary`，统一计算“选中数、是否全为文件、文件总字节数”。
   - 在 [shortcuts.ts](../../packages/core/src/keyboard/shortcuts.ts) 校准 Windows 11 默认快捷键表（如 `Backspace` / `Alt+ArrowUp` 返回上一级）。
2. **`packages/ui`（新增 2 组通用控件）**
   - **M2 所需**：新增 [WinCheckbox.tsx](../../packages/ui/src/components/win11/WinCheckbox.tsx)，基于只读基础组件 `components/ui/checkbox.tsx` 封装 Win11 风格复选框（含 14 px 列表专用小尺寸）。
   - **阶段间补充**：新增 [win-window-frame/](../../packages/ui/src/components/win11/win-window-frame/WinWindowFrame.tsx)（Windows 11 24H2 多标签窗口框架）和 [use-window-drag.ts](../../packages/ui/src/hooks/use-window-drag.ts)（窗口拖动 Hook），供 Playground 模拟真实桌面窗口拖拽与双击最大化；它独立于 `<FileExplorer />`，不会被打进文件管理器产物。
3. **`packages/file-explorer`（交互、视觉态与事件回调）**
   - 对外新增 `onSelectionChange?: (items: FileItem[]) => void` 回调（[index.tsx](../../packages/file-explorer/src/index.tsx#L31)），在 [ExplorerEventsContext.tsx](../../packages/file-explorer/src/context/ExplorerEventsContext.tsx#L61-L69) 中订阅 Store 并在选中路径真正变化时通知外部。
   - 新增 3 个核心交互 Hook：
     - [useExplorerActive.ts](../../packages/file-explorer/src/hooks/useExplorerActive.ts)：追踪当前实例是否获得焦点、浏览器窗口是否失焦，以及当前是鼠标操作还是键盘导航（控制激活蓝、失焦灰、1 px 键盘黑框的切换）；
     - [useMarqueeSelection.ts](../../packages/file-explorer/src/hooks/useMarqueeSelection.ts)：双视图共用的空白区拖拽框选，含 4 px 防误触阈值、普通/`Ctrl`/`Shift` 三种模式、`Esc` 取消恢复、指针贴近容器边缘时 `requestAnimationFrame` 自动滚动；
     - [useExplorerKeyboard.ts](../../packages/file-explorer/src/hooks/useExplorerKeyboard.ts)：按实例隔离的键盘导航（详细信息一维上下、大图标动态测量列数的二维方向键、`Home`/`End`、`Space`、`Enter`、`Backspace`、`Alt+←/→/↑`、`Ctrl+A`、`Esc`）。
   - 升级 [DetailsView.tsx](../../packages/file-explorer/src/components/content/DetailsView.tsx)（四列宽度收束 + 左侧 14 px 留白 + 表头与行首复选框 + 蓝框避开吸顶表头）、[LargeIconsView.tsx](../../packages/file-explorer/src/components/content/LargeIconsView.tsx)（左上角复选框 + 框选）和 [StatusBar.tsx](../../packages/file-explorer/src/components/status-bar/StatusBar.tsx)（严格按 Win11 规则显示“选中 1 个项目 / 已选择 N 个项目”及纯文件总大小）。
4. **测试与工程基准**
   - 新增交互规范 [docs/specs/INTERACTION-CHECKLIST.md](../specs/INTERACTION-CHECKLIST.md)、端到端脚本 [e2e/m2-selection.mjs](../../e2e/m2-selection.mjs)，并扩展 `pnpm visual:audit --scope m2` 复现悬停选中、失焦灰态与蓝色框选三组视觉基准。

### 一图看懂 M2 新增的交互协作关系

```mermaid
graph TD
    Layout[ExplorerLayout 外层容器] --> Active[useExplorerActive 追踪活跃态与键鼠输入方式]
    Active -->|传入 isActive 和 showFocusRing| Content[ExplorerContent 可聚焦内容容器]
    Content --> KB[useExplorerKeyboard 处理方向键与导航快捷键]
    Content --> Views[DetailsView / LargeIconsView 双视图]

    Views --> Click[selectionHelpers 处理单击 / Ctrl / Shift 点选]
    Views --> Marquee[useMarqueeSelection 空白区拖拽框选与自动滚动]
    Views --> Check[WinCheckbox 行首与表头复选框]

    KB -->|调用选择与导航动作| Store[core FinderStore]
    Click -->|调用选择动作| Store
    Marquee -->|实时更新选中集合| Store
    Check -->|调用 toggleSelection / selectAll| Store

    Store -->|selectSelectionSummary| Status[StatusBar 底部统计]
    Store -->|订阅选中变化| Events[ExplorerEventsProvider]
    Events -->|仅在选中集合变化时触发| Callback[宿主 onSelectionChange]
```

### 用两个真实操作走一遍 M2 数据流

#### 场景 1：用户在空白区拖拽框选，并拖到滚动容器底部触发自动滚动
1. 你在 [DetailsView.tsx](../../packages/file-explorer/src/components/content/DetailsView.tsx#L218) 的右侧或底部空白处按下鼠标左键，触发 [useMarqueeSelection.ts](../../packages/file-explorer/src/hooks/useMarqueeSelection.ts#L310) 的 `onPointerDown`。
2. Hook 先检查点击目标是不是文件行、表头、按钮或原生滚动条轨道；确认是空白处后，记录初始选中快照、起点内容坐标与框选模式（普通替换 / `Ctrl` 反转 / `Shift` 追加），并在 `window` 上挂临时 `pointermove` / `pointerup` / `keydown(Escape)` 监听。
3. 鼠标移动超过 `4 px` 阈值后进入框选状态：根据滚动容器内容坐标画出蓝色半透明 [MarqueeOverlay.tsx](../../packages/file-explorer/src/components/content/MarqueeOverlay.tsx)（在详情视图中上边界自动避开吸顶表头），同时遍历带 `data-path` 的条目做矩形相交检测，集合有变化时调用 `store.setSelection(...)`。
4. 指针贴近容器上下边缘 `28 px` 内时，通过 `requestAnimationFrame` 持续滚动容器并重新计算相交条目；松开鼠标后设置 `justDraggedRef` 标记，防止紧随其后的 `click` 事件把刚框选的结果误清空。如果中途按 `Esc`，则恢复拖拽前的初始选中快照。

#### 场景 2：用户在列表里用键盘 `Ctrl+↓` 移动焦点，再按 `Space` 加选，最后切到别的窗口
1. 按下 `Ctrl+ArrowDown` 时，[ExplorerLayout.tsx](../../packages/file-explorer/src/components/ExplorerLayout.tsx#L37) 的捕获阶段监听先通过 `useExplorerActive` 把 `isKeyboardFocus` 设为 `true`，准备亮出 1 px 键盘焦点框。
2. 事件传到 [ExplorerContent.tsx](../../packages/file-explorer/src/components/content/ExplorerContent.tsx#L131) 绑定的 `useExplorerKeyboard`：判断不是输入框后，根据视图模式（详情视图列数为 1，大图标视图实时测量当前每行列数）算出下一项索引，因按着 `Ctrl` 键而调用 `store.setFocusedPath(nextItem.path)`——只移焦点，不改动已有 `selectedPaths`，并调用 `scrollIntoView` 让焦点项滚入视野。
3. 再按 `Space`，触发 `store.toggleSelection(focusedPath)` 把焦点项加入选中集合；`StatusBar` 通过 `selectSelectionSummary` 自动刷新计数，同时 `ExplorerEventsProvider` 比对前后路径列表发现变化，触发宿主的 `onSelectionChange(items)`。
4. 此时把焦点点到页面其他区域或切走浏览器标签页，`useExplorerActive` 捕获 `blur` / `window blur` 将 `isActive` 置为 `false`，[selectionHelpers.ts](../../packages/file-explorer/src/components/content/selectionHelpers.ts#L54-L56) 自动把选中项从蓝色切换为 Windows 11 失焦浅灰色。

---

## 三、红 / 黄 / 绿 三级诊断清单

### 红灯（0 项）

本次审查未发现破坏依赖边界、污染宿主样式、违反 shadcn 只读规范或导致核心功能失效的红灯问题。

---

### 黄灯（M2 新发现 5 项）

| 编号 | 问题现象与代码位置 | 具体影响 | 建议处理时机与最小改法 |
| :--- | :--- | :--- | :--- |
| **M2-黄 1** | **键盘快捷键只绑在主内容区，焦点在顶栏或状态栏时不生效**：[ExplorerContent.tsx](../../packages/file-explorer/src/components/content/ExplorerContent.tsx#L126-L132) 承载 `onKeyDown`，而导航按钮与视图按钮位于 [ExplorerLayout.tsx](../../packages/file-explorer/src/components/ExplorerLayout.tsx#L40-L64) 的兄弟区域。 | 用户点击导航栏“后退”或状态栏“大图标”后，焦点留在按钮上，再按 `Alt+←/→`、`Ctrl+A` 没反应。进入 **M3** 启用命令栏按钮和 `Ctrl+C/X/V`、`Delete`、`F2` 后，这个问题会变得非常明显。 | **建议在 M3 开工改造快捷键时一并调整**：将实例级全局快捷键监听上移到 `ExplorerLayout` 根容器（仍按实例隔离，且跳过输入框与原生按钮的 `Enter`/`Space`）。 |
| **M2-黄 2** | **表头全选框未体现“部分选中（半选）”态**：[DetailsView.tsx](../../packages/file-explorer/src/components/content/DetailsView.tsx#L260-L266) 只传了 `checked={allSelected}`；且只读基础组件 [checkbox.tsx](../../packages/ui/src/components/ui/checkbox.tsx#L22) 的指示器写死了 `<CheckIcon />`。 | 当目录里只选中部分文件时，表头复选框看起来和“全未选”一样；即使改成传入 `"indeterminate"`，底层只读基础组件仍会画对号而非横杠。 | **不阻断 M3，可按需顺手优化**：在不修改 `components/ui/checkbox.tsx` 的前提下，在 `WinCheckbox` 中为 `data-[state=indeterminate]` 隐藏内部 SVG 并用伪元素画横杠，再在 `DetailsView` 传入 `"indeterminate"`。 |
| **M2-黄 3** | **`FileExplorer` 压缩产物体积增加 32.2 KB（170.2 KB → 202.4 KB）**：见 `pnpm run check:treeshake` 实测输出。 | 接入 `WinCheckbox` 引入了 `@radix-ui/react-checkbox` 及其 Radix 基础工具包，同时因只读 `checkbox.tsx` 引用 `CheckIcon` 带入了 `lucide-react`。 | **属合理增量，保持监控即可**：M3 接入 `ContextMenu`/`Dialog`/`DropdownMenu` 会复用同一批 Radix 基础工具；每次里程碑收尾继续跑 `check:treeshake` 守住基线即可。 |
| **M2-黄 4** | **拖拽框选每次指针移动全量查询 DOM 并调用 `getBoundingClientRect()`**：[useMarqueeSelection.ts](../../packages/file-explorer/src/hooks/useMarqueeSelection.ts#L221-L239)。 | 当前几十到几百项非常流畅；但到 **M6 接入 `@tanstack/react-virtual` 虚拟滚动**时，滚出视口的条目已卸载出 DOM，纯靠 DOM 相交检测会漏掉滚出视口的已选条目。 | **无需现在改，留待 M6**：接入虚拟滚动时，改为基于虚拟列表项偏移索引或跨滚动区间记录来计算框选命中。 |
| **M2-黄 5** | **3 处文档链接断链**：[ROADMAP.md](../ROADMAP.md#L112)、[M2-selection.md（计划）](../plans/M2-selection.md#L77)、[M2-selection.md（验收）](../acceptance/M2-selection.md#L123) 均链接到 `WIN11-INTERACTION-CHECKLIST.md`，但实际文件名是 [INTERACTION-CHECKLIST.md](../specs/INTERACTION-CHECKLIST.md)。 | 点击跳转会提示文件不存在，容易在 M3 补充“编辑操作”对照项时找错文件。 | **进入 M3 前可直接修复**，将 3 处链接改为 `INTERACTION-CHECKLIST.md`（只需改 3 行文档）。 |

> **关于阶段间新增的 `WinWindowFrame` 与 `useWindowDrag` 的边界评估**：  
> 这组代码（共约 980 行含单测）位于 `@win-explorer/ui`，原本的桌面窗口管理器规划属于 V3，但提前整理出来是为了让 Playground 真实还原 Windows 11 窗口体验。经核实，它们**不依赖任何文件管理器业务、也未进入 `<FileExplorer />` 打包产物**，属于干净的通用 UI Kit 资产；不过在 M3 ~ M5 期间，建议把精力集中在文件管理器核心功能上，不再继续扩展窗口框架能力。

---

### M1 遗留 5 项黄灯的进展追踪

对照 [M1 体检报告](M1-HEALTH-CHECK-AND-GUIDE.md#L111-L122) 登记的 5 项黄灯，在 M2 中的状态如下：

| M1 编号 | 原问题摘要 | M2 后的最新状态 |
| :--- | :--- | :--- |
| **M1-黄 2** | 详情视图 4 列宽度静态写死 | M2 将行宽收束为四列合计宽度并保留左侧 14 px 留白以配合框选，仍未改为动态列宽；继续按计划留到 **M5 自定义列 / M6 列宽拖拽**。 |
| **M1-黄 3** | `SidebarNav` / `CommandBar` 未实现区域的“假可点击”外观 | M2 未改动这两块；**M3 将直接把 `CommandBar` 全部做活**，`SidebarNav` 在 M4 替换为真实目录树。 |
| **M1-黄 4** | `core` 权限与同名冲突策略尚未接通 | **正是 M3 的核心任务**，M3 开工设计时一并敲定。 |
| **M1-黄 5** | `@tanstack/react-table` v9 写法提示 & `core` 残留英文注释 | 状态不变；M2 新增代码全部保持简体中文注释，旧文件注释随后续改动顺手替换。 |
| **M1-黄 6** | `explorer.css` 预置较多变量 & `packages/ui/assets` 存有 4.2 MB 备用 PNG | M2 已实际消费其中一批选中与框选变量；备用 PNG 仍留在仓库（因 `files: ["dist"]` 不影响发包），确认彻底不需要后可统一删除。 |

---

### 绿灯（M2 做得扎实、值得延续的部分）

1. **核心状态与交互分层克制**：`anchorPath`、`focusedPath`、`selectedPaths` 全部收在 `packages/core` 中且有完整边界测试（连选、切目录清理、刷新保留），而 `useExplorerActive`、`useMarqueeSelection`、`useExplorerKeyboard` 这类依赖 DOM 焦点和坐标的纯交互逻辑放在 `packages/file-explorer/src/hooks/`。审查时有一处例外：判断按键是否来自输入框的 `isEditableTarget` 仍由 core 导出。
2. **多实例与宿主隔离守得很牢**：`useExplorerKeyboard` 绝不监听全局 `window`；`useExplorerActive` 与 `ExplorerEventsProvider` 全部按组件实例独立运行；`FileExplorer.test.tsx` 实测了“同页两个实例切换焦点互不串键、输入框内按快捷键不劫持”。
3. **测试维度从“单测”升级到了“单测 + E2E + 视觉审计”**：不仅补了 34 条单元测试，还搭建了 `e2e/m2-selection.mjs` 验证真实浏览器下的框选、复选框、修饰键多选和自动滚动，这类依赖真实布局坐标的交互靠 E2E 保障比 jsdom 模拟可靠得多。
4. **`onSelectionChange` 事件防抖动设计合理**：在 [ExplorerEventsContext.tsx](../../packages/file-explorer/src/context/ExplorerEventsContext.tsx#L15-L22) 中按路径数组做了浅比较，并且通过 `ref` 读取最新回调，宿主传内联函数既不会引发子树重渲染，也不会在无关状态变化时误触发回调。

---

## 四、30 分钟读懂 M2：核心源码导读路线

如果只想快速掌握 M2 新增的机制，按下面顺序看这 **7 组文件**就够了（无需通读测试和 Playground 代码）：

| 顺序 | 文件路径 | 建议用时 | 重点看什么 |
| :--- | :--- | :--- | :--- |
| 1 | [packages/core/src/core/store/selection.ts](../../packages/core/src/core/store/selection.ts) | 4 分钟 | 看懂 `selectSingle`、`toggleSelection`、`selectRange`、`setFocusedPath` 如何协同维护 `selectedPaths` / `anchorPath` / `focusedPath`。 |
| 2 | [packages/core/src/core/selectors.ts](../../packages/core/src/core/selectors.ts#L87-L137) | 2 分钟 | 看 `selectSelectionSummary` 如何按 `WeakMap` 缓存选中统计，确保 `useSyncExternalStore` 引用稳定。 |
| 3 | [packages/file-explorer/src/context/ExplorerEventsContext.tsx](../../packages/file-explorer/src/context/ExplorerEventsContext.tsx) | 3 分钟 | 看 `onSelectionChange` 如何订阅 Store 并做去重，而不触发 React 上下文重渲染。 |
| 4 | [packages/file-explorer/src/hooks/useExplorerActive.ts](../../packages/file-explorer/src/hooks/useExplorerActive.ts) | 3 分钟 | 看组件怎么区分“激活蓝 / 失焦灰”以及“鼠标点选（无黑框）/ 键盘导航（有 1 px 黑框）”。 |
| 5 | [packages/file-explorer/src/components/content/selectionHelpers.ts](../../packages/file-explorer/src/components/content/selectionHelpers.ts) | 2 分钟 | 看双视图共用的点选分发函数和 5 种条目视觉态类名计算。 |
| 6 | [packages/file-explorer/src/hooks/useExplorerKeyboard.ts](../../packages/file-explorer/src/hooks/useExplorerKeyboard.ts) | 6 分钟 | 看快捷键如何与 `core` 的 `matchShortcut` 配合、大图标如何动态测列数，以及怎么做到不抢宿主快捷键。 |
| 7 | [packages/file-explorer/src/hooks/useMarqueeSelection.ts](../../packages/file-explorer/src/hooks/useMarqueeSelection.ts) | 8 分钟 | 看空白区框选的坐标系转换、避开吸顶表头、`Esc` 恢复快照和边缘自动滚动机制。 |

---

## 五、进入 M3（能操作）前的建议动作

1. **可选快修（5 分钟，不涉及架构改动）**：
   - 修复 **M2-黄 5** 的 3 处 `WIN11-INTERACTION-CHECKLIST.md` 文档断链；
   - 如在意表头部分选中视觉，可顺手补上 **M2-黄 2** 的 `indeterminate` 半选横杠。
2. **M3 开工设计时顺带解决的 3 件事**：
   - 将 **M2-黄 1** 的实例级快捷键监听从 `ExplorerContent` 上移到 `ExplorerLayout`，让命令栏操作与键盘快捷键无缝衔接；
   - 解决 **M1-黄 4**（条目级 `FilePermissions` 与适配器 `capabilities` 联动禁用按钮/菜单项，以及 `copy`/`move` 同名冲突策略契约）；
   - 替换 **M1-黄 3** 中 `CommandBar` 的占位按钮为真实可用命令。
3. **开工前先对齐 M3 一页纸契约**：M3 会首次大面积引入浮层与编辑状态（右键菜单、新建/排序/查看下拉、原地重命名草稿、删除确认弹窗、同名冲突弹窗与轻提示），建议开工前先拍板 `core` 冲突处理接口和 `@win-explorer/ui` 要封装的 Win11 菜单/弹窗组件清单，再写业务代码。
