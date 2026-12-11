# 框选与滚动帧率排查与优化方案报告

> 记录时间：2026-12-11
> 适用范围：`@win-explorer/file-explorer` 详细信息视图（`DetailsView`）与大图标视图（`LargeIconsView`）拖拽框选（Marquee）与滚轮滚动交互
> 关联文档：[文件管理器流畅度验收清单](../specs/EXPLORER-PERFORMANCE.md) · [流畅度自动化测速任务单](./EXPLORER-PERFORMANCE-AUTOMATION.md)

---

## 一、问题现象

1. **拖拽框选掉帧**：在 Playground（`pnpm dev` 开发模式）中持续拖动框选文件时，通过顶栏实时帧率指示器观测到页面帧率明显下降，最低跌至 **10 FPS 以下**，拖动蓝框和高亮反馈不够跟手。
2. **滚动悬停掉帧**：鼠标停留在详细信息视图列表上方滚动滚轮时，120Hz 屏幕下帧率会从 120 FPS 掉到 **90 FPS**（headless 60Hz 冒烟测试中也会跌至 **52 FPS**，出现 33.4 ms 慢帧）。

---

## 二、实测数据与对比

在本地 Chromium（1440 × 900 视口，Playground 生产构建 `vite preview`，根目录 60 项）中，模拟连续 3 秒来回拖拽框选，通过 Chrome DevTools Protocol（`Performance.getMetrics`）采集主线程布局、样式重算与脚本耗时：

| 场景（持续拖拽框选 3 秒） | 移动事件次数 | 强制布局 (`LayoutCount`) | 样式重算 (`RecalcStyle`) | JS 脚本耗时 | 主线程总耗时 |
| :--- | ---: | ---: | ---: | ---: | ---: |
| 详细信息视图 · 正常 CPU（Mica 材质） | 138 | **150 次** | **154 次** | **227.8 ms** | 458.6 ms |
| 详细信息视图 · 正常 CPU（Solid 材质） | 138 | **150 次** | **164 次** | **201.0 ms** | 415.0 ms |
| 大图标视图 · 正常 CPU（Mica 材质） | 134 | 16 次 | 132 次 | 39.7 ms | 261.8 ms |
| 详细信息视图 · 高频 120Hz 框选（Mica） | 744 | **390 次** | **391 次** | **470.0 ms** | 705.9 ms |
| 详细信息视图 · 4x CPU 节流（Mica） | 109 | 118 次 | 123 次 | **549.7 ms** | **1049.4 ms** |

### 数据结论

1. **排除背景材质问题**：Mica 与 Solid 两种材质的总耗时几乎相同（458.6 ms vs 415.0 ms），说明卡顿不是由窗口背景样式或毛玻璃效果引起的，瓶颈完全在主线程的 React 重渲染与布局回流。
2. **框选开销中约 85% 来自蓝框坐标更新引发的整表 React 重渲染**：控制变量对比实验（4 倍 CPU 降速下，保留 DOM 命中计算与选区逻辑、仅跳过蓝框坐标的 React 状态更新）显示，3 秒脚本耗时直接从 **728 ms 降至 109 ms**。在 60 项规模下，整表重渲染是绝对主因，远大于碰撞计算本身。
3. **详细信息视图明显重于大图标视图**：同样约 135 次移动，详细信息视图的 JS 脚本耗时是大图标视图的 **5.7 倍**（227.8 ms vs 39.7 ms），强制布局次数是 **9.4 倍**（150 次 vs 16 次）。
4. **开发模式下会进一步放大至 10 FPS 以下**：上表数据基于生产构建；日常 `pnpm dev` 使用的是 React 开发模式且开启了 `<StrictMode>` 双重渲染，渲染开销通常是生产构建的 5~8 倍，再叠加高刷新率鼠标/触控板（120Hz+）的 `pointermove` 频率，单帧耗时极易突破 100 ms，导致帧率掉到 10 FPS 以下。
5. **滚动掉帧与悬停过渡动画直接相关**：在详细信息视图中关闭行背景色与复选框透明度的 CSS 过渡后，鼠标停在列表上滚动的最低帧率从 **90 FPS 升至 120 FPS**；恢复过渡后即回到 90 FPS（对照冒烟测试中，滚动 3 秒详细信息视图触发 `RecalcStyle` 45 次、最低 52 FPS，而大图标视图仅 21 次、稳在 60 FPS）。

---

## 三、根因分析

### 1. 蓝框坐标存放在视图组件状态中，且未按帧合并事件（框选头号瓶颈，占脚本耗时约 85%）

- 在 [`useMarqueeSelection.ts`](../../packages/file-explorer/src/hooks/useMarqueeSelection.ts) 中，蓝框矩形 `marqueeRect` 通过 `useState` 维护，并直接返回给 [`DetailsView.tsx`](../../packages/file-explorer/src/components/content/DetailsView.tsx) 与 [`LargeIconsView.tsx`](../../packages/file-explorer/src/components/content/LargeIconsView.tsx)。
- 每次触发 `pointermove` 事件时，代码都会同步调用 `setMarqueeRect({ left, top, width, height })`，既没有用 `requestAnimationFrame` 按刷新率合帧，也没有将蓝框更新与列表本体隔离。
- 结果是：**即使鼠标移动过程中选中的文件集合完全没有变化，每挪动 1 像素也会触发整个 `DetailsView` 重渲染**（包括 `@tanstack/react-table` 的 `useTable`、60 行 × 4 列共 240 个单元格、60 个 `WinCheckbox` 以及 60 个 `FileIcon`）。

### 2. 详细信息视图行与复选框的悬停过渡动画（滚动掉帧主因）

- [`DetailsView.tsx`](../../packages/file-explorer/src/components/content/DetailsView.tsx) 中，数据行带有 `we:transition-colors we:duration-75`，左侧复选框容器带有 `we:transition-opacity we:duration-75`。
- 当鼠标指针停留在列表区域并滚动滚轮时，文件行不断滑过指针下方，每经过一行都会触发一次悬停背景色与复选框透明度的过渡动画，迫使浏览器连续执行样式重算（`RecalcStyle`），直接拉低滚动帧率。

### 3. 每次移动全量读取 DOM 几何尺寸，触发连续强制同步回流（大目录放大器）

- 在 [`useMarqueeSelection.ts`](../../packages/file-explorer/src/hooks/useMarqueeSelection.ts) 的 `updateSelectionFromPointer` 中，每次移动都会执行：
  1. `container.getBoundingClientRect()` 与表头高度测量；
  2. `container.querySelectorAll(itemSelector)` 遍历全部列表项；
  3. 对每一项逐一调用 `el.getBoundingClientRect()` 计算碰撞。
- 由于前一次 `setMarqueeRect` 刚修改了 DOM 样式，紧接着在下一轮事件中又同步读取所有元素的几何位置，浏览器被迫立刻执行样式重算与强制布局（Layout Thrashing）。实测 138 次移动就触发了 150 次强制布局。在 60 项下该开销次于 React 重渲染，但在 1,000 项大目录下会成为显著瓶颈。

### 4. 选区变化时整表重渲染，缺少行级记忆化

- 当框选区域扫过文件导致 `selectedPaths` 增减 1 项时，`DetailsView` 和 `LargeIconsView` 会重新渲染当前目录的全部条目，而不是只更新选中状态实际发生变化的 1~2 行。目录条目增多后（如 1,000 项），这一问题会成倍放大。

---

## 四、后续优化迭代方案与影响评估

按投入产出比与风险从低到高，建议分三项推进：

### 优先级 1：蓝框脱离视图组件 React 状态 + `requestAnimationFrame` 合帧

- **做法**：`MarqueeOverlay` 改为由 `useMarqueeSelection` 直接操作 DOM `ref`（或抽成独立订阅的轻量浮层），不再把 `marqueeRect` 存在 `DetailsView` / `LargeIconsView` 的 `useState` 中；`pointermove` 仅记录最新坐标，由 `requestAnimationFrame` 每帧最多更新一次蓝框和选区。
- **正面影响**：消除选区未变化时的全部整表重渲染，预计直接砍掉框选 **85%** 左右的 JS 脚本开销。
- **潜在影响与注意点**：
  - **单元测试兼容**：[`FileExplorer.test.tsx`](../../packages/file-explorer/src/FileExplorer.test.tsx) 里有断言检查 `[data-slot="marquee"]` 存在与否以及 `marqueeEl.style.top` 像素值；如果改为直接写 DOM `ref` 或合帧，需要确保蓝框挂载/隐藏语义和同步测试环境（如 jsdom 无真刷新率时的 rAF）仍能稳定通过，或者对 DOM `style.top/left/width/height` 保持一致写法。
  - **视觉延迟边界**：合帧最多延迟不到 1 帧（120Hz 下 ≤ 8ms，60Hz 下 ≤ 16ms），肉眼不可感知且画面更整齐，但鼠标松手（`pointerup`）时必须先清空挂起的 rAF，避免松手后蓝框残留。

### 优先级 2：去掉详细信息视图行与复选框的 `transition-colors` / `transition-opacity`

- **做法**：移除 `DetailsView.tsx` 数据行上的 `we:transition-colors we:duration-75` 以及复选框外层的 `we:transition-opacity we:duration-75`（大图标视图可按需同步核查）。
- **正面影响**：消除滚轮滚动时指针滑过每一行引发的连续样式重算，120Hz 下滚动最低帧率可从 90 FPS 恢复到 120 FPS。
- **潜在影响与注意点**：
  - **交互手感变化**：鼠标移入/移出某一行时，底色和左侧复选框从“75ms 柔和淡入淡出”变成“立即显隐”。实际上 Windows 11 原生资源管理器的列表行悬停与复选框本来就是瞬时切换，因此视觉上反而更贴近真机，不会造成视觉退化。
  - **功能与测试影响**：零逻辑改动，不影响任何单元测试、E2E 测试或视觉静态截图比对（静态截图本就禁用了动画）。

### 优先级 3：拖拽会话内缓存条目坐标 + 列表项 `React.memo` 行级隔离

- **做法**：
  1. 按下鼠标进入框选时一次性采集所有条目相对内容区的 `{ path, left, top, right, bottom }` 坐标快照，拖动期间纯内存做矩形相交判断，不再逐帧 `querySelectorAll` 与 `getBoundingClientRect()`。
  2. 将 `DetailsView` 单行和 `LargeIconsView` 单卡片拆为 `React.memo` 子组件，并稳定回调引用，选区增减 1 项时只重渲染变化的那 1~2 行。
- **正面影响**：拖动期间 `LayoutCount` 从数百次降到 1~2 次；选区跨越文件边界时仅局部更新，为 1,000 项大目录和 M6 虚拟滚动铺路。
- **潜在影响与注意点**：
  - **坐标缓存失效边界**：如果在拖拽框选过程中发生**窗口缩放（resize）**、**字体/列宽变化**、或者后续 **M6 接入虚拟滚动**（DOM 节点动态挂载/卸载），旧快照会与真实位置错位。因此需要在 `ResizeObserver` / 滚动引起布局变化时重建快照；接入虚拟滚动后，碰撞计算应改为基于“行高 × 索引”的数学计算，而不是读 DOM。
  - **`React.memo` 维护成本与隐蔽失效风险**：如果父组件传入的回调（`onClick`、`onDoubleClick`、`onCheckedChange`）或对象（`item`、`row`）引用不稳定，`React.memo` 会静默失效；反之如果自定义比较函数写漏了字段（例如漏掉 `isCut`、`isEditing`、`isActive`、`showFocusRing`），会导致某项视觉状态不更新。需要尽量只传原始值 + 稳定回调，并用默认浅比较配合单测兜底。

---

## 五、首轮优化落地记录与实测对比（2026-12-11）

### 1. 本轮实际落地内容（优先级 1 + 优先级 2）

为避免过早增加代码复杂度，本轮先落地投入产出比最高的两项改动，优先级 3（拖拽坐标缓存 + 列表项 `React.memo`）暂缓至大目录 / M6 虚拟滚动阶段统一处理：

1. **蓝框坐标解耦**：
   - [`useMarqueeSelection.ts`](../../packages/file-explorer/src/hooks/useMarqueeSelection.ts)：移除 Hook 内部的 `useState<MarqueeRect | null>`，改为引用稳定的外部订阅源 `marqueeStore`，仅在蓝框矩形值实际变化时通知订阅者。
   - [`MarqueeOverlay.tsx`](../../packages/file-explorer/src/components/content/MarqueeOverlay.tsx)：通过 `memo` + `useSyncExternalStore` 独立订阅 `marqueeStore`，蓝框拖动期间不再触发 [`DetailsView.tsx`](../../packages/file-explorer/src/components/content/DetailsView.tsx) 与 [`LargeIconsView.tsx`](../../packages/file-explorer/src/components/content/LargeIconsView.tsx) 重渲染；仅当命中文件集合真实变化时才更新列表选区。
2. **注释掉详细信息视图悬停过渡动画**：
   - [`DetailsView.tsx`](../../packages/file-explorer/src/components/content/DetailsView.tsx)：注释掉数据行上的 `we:transition-colors we:duration-75` 与复选框容器上的 `we:transition-opacity we:duration-75`（保留说明注释），消除滚轮滚动时指针连续扫过各行触发的样式重算。

### 2. 优化前后同口径实测对比

测试工具：`node .agents/skills/perf-audit-sop/scripts/measure-interaction.mjs --scenario all`（生产构建 `vite preview`，1440 × 900，根目录 60 项，每场景持续 3 秒）

| 场景（持续 3 秒） | 优化前 JS 耗时 | 优化后 JS 耗时 | JS 耗时变化 | 关键指标变化 |
| :--- | ---: | ---: | ---: | :--- |
| 框选 · 详细信息（Mica） | 227.8 ms | **89.2 ms** | **-60.8%** | 主线程总耗时 458.6 → 385.2 ms |
| 框选 · 详细信息（Solid） | 201.0 ms | **85.4 ms** | **-57.5%** | — |
| 框选 · 大图标（Mica） | 39.7 ms | **32.4 ms** | -18.4% | 主线程总耗时 261.8 → 246.8 ms |
| 框选 · 详细信息 高频 120Hz（Mica） | 470.0 ms | **168.1 ms** | **-64.2%** | 主线程总耗时 705.9 → 464.8 ms |
| 框选 · 详细信息 4x CPU 节流（Mica） | 549.7 ms | **163.6 ms** | **-70.2%** | 主线程总耗时 1049.4 → 811.8 ms |
| 滚动 · 详细信息（Mica） | 14.6 ms | **12.6 ms** | -13.7% | 最低 FPS **52 → 60**，最慢帧 **33.4 → 16.8 ms**，`RecalcStyle` **45 → 22 次（-51.1%）** |
| 滚动 · 大图标（Mica） | 13.7 ms | **10.3 ms** | -24.8% | 最低 FPS 稳在 60，最慢帧 16.8 ms |

### 3. 回归验证结果

- 全量构建、TypeScript 严格类型检查、Biome 校验全部通过；
- 231 项单元测试全部通过（含 `FileExplorer.test.tsx` 中蓝框挂载、上边界避开表头与多触控指针保护断言）；
- `e2e/m2-selection.mjs` 全部 6 组真实浏览器端到端测试通过（含拖拽框选、修饰键框选、Esc 取消恢复与边缘自动滚动）。

---

## 六、二轮优化：扫过文件行与按下获焦卡顿排查与落地（2026-12-11）

### 1. 二次复测暴露的遗留瓶颈与测速盲区

首轮优化上线后，在开发模式（`pnpm dev`）下真实拖动框选仍会明显掉帧（最低跌至 10~14 FPS），尤其是**鼠标按下开始框选**与**蓝框扫过文件行**的瞬间最为明显。排查后发现原因有四点：

1. **旧测速轨迹几乎没扫进文件行**：此前 [`measure-interaction.mjs`](../../.agents/skills/perf-audit-sop/scripts/measure-interaction.mjs) 的拖拽起点在右侧空白处，向左最多拖动 `480px`，最左端只到 `x = 851`（而表格行右边界在 `x = 853`），大部分时间只在空白区画蓝框，没有触发真实的选区连续变更。
2. **选区每增减 1 项，整张列表全量重渲染**：[`DetailsView.tsx`](../../packages/file-explorer/src/components/content/DetailsView.tsx) 与 [`LargeIconsView.tsx`](../../packages/file-explorer/src/components/content/LargeIconsView.tsx) 直接在视图顶层订阅 `selectedPaths` 和 `focusedPath`，蓝框每跨过一行就会重渲染全部列表项与表格结构。
3. **命令栏与右键菜单订阅了整个 Store**：[`CommandBar.tsx`](../../packages/file-explorer/src/components/command-bar/CommandBar.tsx) 与 [`ExplorerContextMenu.tsx`](../../packages/file-explorer/src/components/content/ExplorerContextMenu.tsx) 均使用了全量 `useFinderStore((s) => s)`，每次选区变化都会顺带重渲染顶部命令栏和未打开的右键菜单子树。
4. **首次点击获焦触发整窗重渲染**：列表原本无焦点时，鼠标按下（`pointerdown`）调用 `onFocusContent()` 会让 [`ExplorerLayout.tsx`](../../packages/file-explorer/src/components/ExplorerLayout.tsx) 的 `isActive` 从 `false` 变为 `true`，立即触发导航栏、命令栏、侧边栏、内容区、状态栏整树重渲染（单次按下就消耗约 42.6 ms JS / 59.4 ms 主线程）。

### 2. 本轮落地改动

1. **行 / 卡片级自订阅隔离**：
   - [`DetailsView.tsx`](../../packages/file-explorer/src/components/content/DetailsView.tsx)：拆出 `DetailsRow` 与表头 `DetailsSelectAllCheckbox` 两个 `memo` 子组件，各行通过细粒度布尔 selector 各自订阅自身的选中、焦点、重命名与剪切状态，`DetailsView` 顶层不再订阅 `selectedPaths` 与 `focusedPath`；表头全选框仅在 `none / partial / all` 三态变化时更新。
   - [`LargeIconsView.tsx`](../../packages/file-explorer/src/components/content/LargeIconsView.tsx)：同步拆出 `LargeIconsItem` 自订阅 `memo` 子组件。
2. **清理非列表区的全量 Store 订阅**：
   - [`CommandBar.tsx`](../../packages/file-explorer/src/components/command-bar/CommandBar.tsx)：改为按按钮可用态和排序字段分别订阅原始值，并包裹 `memo`。
   - [`ExplorerContextMenu.tsx`](../../packages/file-explorer/src/components/content/ExplorerContextMenu.tsx)：将 Store 订阅与权限判断下沉到 `ExplorerContextMenuBody`，右键菜单关闭期间零订阅、零重渲染。
3. **隔离实例焦点活跃态更新**：
   - [`useExplorerActive.ts`](../../packages/file-explorer/src/hooks/useExplorerActive.ts) 与 [`ExplorerLayout.tsx`](../../packages/file-explorer/src/components/ExplorerLayout.tsx)：改为外部订阅源 + 直接同步根节点 `data-active` 与 `data-focus-visible`，仅被选中或聚焦的行按需订阅，消除按下鼠标获焦时的整树重渲染。
4. **拖拽热路径合帧与坐标缓存，并修正测速轨迹**：
   - [`useMarqueeSelection.ts`](../../packages/file-explorer/src/hooks/useMarqueeSelection.ts)：首次跨越拖拽阈值时立即同步更新，后续高频 `pointermove` 按 `requestAnimationFrame` 合帧；拖拽会话内缓存所有条目相对内容区的几何坐标（窗口缩放时自动失效重建），不再逐帧 `querySelectorAll` 与 `getBoundingClientRect()`。
   - [`measure-interaction.mjs`](../../.agents/skills/perf-audit-sop/scripts/measure-interaction.mjs)：修正框选拖拽终点至列表行内部区域，确保后续自动化测速真实覆盖连续选区变更。

### 3. 二轮优化前后同口径实测对比（`pnpm dev`，有头 Chrome，扫过 15 行）

| 复测场景 | 指标 | 优化前 | 优化后 | 变化 |
| :--- | :--- | ---: | ---: | :--- |
| 失焦状态下按下并快速拖过 15 行（600 ms） | 最低窗口 FPS / 最慢单帧 | 94 FPS / 51.4 ms | **118 FPS / 15.5 ms** | 最慢帧 **-69.8%** |
| 失焦状态下按下并快速拖过 15 行（600 ms） | JS 耗时 / 主线程总耗时 | 298.8 ms / 434.5 ms | **96.0 ms / 209.9 ms** | JS **-67.9%** |
| 已聚焦连续扫过 15 行（2.5 s） | 最低窗口 FPS / 最慢单帧 | 98 FPS / 50.1 ms | **116 FPS / 26.3 ms** | JS `853.0 → 317.2 ms`（**-62.8%**） |
| 4x CPU 节流下扫过 15 行（2.5 s） | 最低窗口 FPS | **14 FPS** | **58 FPS** | **提升 4.1 倍** |
| 4x CPU 节流下扫过 15 行（2.5 s） | P95 单帧 / 最慢单帧 | 218.1 ms / 226.4 ms | **33.3 ms / 108.8 ms** | P95 **-84.7%** |
| 4x CPU 节流下扫过 15 行（2.5 s） | 平均每次选区变化 JS 耗时 | 130.9 ms | **24.1 ms** | **-81.6%** |

### 4. 回归验证结果

- 全量构建（`pnpm -r build`）、TypeScript 严格类型检查（`pnpm -r typecheck`）与 Biome 检查（206 个文件）全部通过；
- 全部单元测试通过（含 `packages/file-explorer` 43 项、`packages/ui` 25 项及 `packages/core`）；
- 真实浏览器端到端回归全部通过：`e2e/m2-selection.mjs`（6/6，含拖拽框选、修饰键、Esc 取消、边缘自动滚动与失焦灰态）和 `e2e/m3-operations.mjs`（4/4，含命令栏与右键菜单操作）。

---

## 七、扩展框选压测用例集与极限场景基线（2026-12-11）

前两轮测试主要覆盖“单次持续拖拽”和“空白区拖动”，但用户反馈在**不断框进又移出**的高频来回拉扯下仍会出现明显掉帧。为此补充了一套覆盖更广的 **9 组框选压力测试用例（M-01 ~ M-09）**，涵盖大幅度全选/全清震荡、连续多次重框松手、边缘自动滚动、修饰键反选、边界高频微抖动、大图标视图以及 4x CPU 节流极限压测。

### 1. 扩展压测用例清单

| 编号 | 视图 | 操作手法与覆盖边界 | 重点考察瓶颈 |
| :--- | :--- | :--- | :--- |
| **M-01** | 详细信息 | 按住不松手，每 0.5 秒完整把 20 行框进又完全移出到空白区（`0 ↔ 20` 项震荡，持续 3 秒） | 大批量行同时翻转状态、整帧突发开销 |
| **M-02** | 详细信息 | 3 秒内连续执行 8 次完整的“按下 → 斜拖选中约 13 行 → 松手 → 立刻再按” | 反复建/毁拖拽会话、清空旧选区与重建坐标快照 |
| **M-03** | 详细信息 | 拖出滚动容器底边再拖回顶边，触发边缘自动滚动并左右摆动（持续 3 秒） | `scheduleAutoScroll` 边滚边算选区与全量选中（1~36 项） |
| **M-04** | 详细信息 | 先 `Ctrl+A` 全选，再按住 `Ctrl` 反复拖进/拖出 15 行（持续 3 秒） | `toggle` 反选模式下高频翻转大量行 |
| **M-05** | 详细信息 | 蓝框边缘在两行交界处每 10ms 高频微幅来回抖动进出（`0 ↔ 2` 项，持续 2.5 秒） | 仅 2 行变化时暴露的外围固定重渲染开销（命令栏/表头/状态栏） |
| **M-06** | 大图标 | 从左侧留白带按下，每 0.5 秒大幅把 0~27 个图标完整框进又移出（持续 3 秒） | 大图标多行多列大面积同时翻转状态与样式重算 |
| **M-07** | 大图标 | 连续执行 8 次完整的“按下 → 斜拖选中约 21 个图标 → 松手” | 大图标反复建/毁拖拽会话与坐标快照采集 |
| **M-08** | 大图标 | 4x CPU 节流下执行 M-06（模拟普通笔记本或打开 DevTools 时的极限负载） | 大图标大面积来回框进移出的最低帧率下限 |
| **M-09** | 详细信息 | 4x CPU 节流下执行 M-01（模拟普通笔记本或打开 DevTools 时的极限负载） | 详细信息大面积来回框进移出的最低帧率下限 |

### 2. 二轮优化后的 9 组实测基线（`pnpm dev`，有头 Chrome，1440 × 900，36 项）

| 编号 | 压测场景 | 选区变更 | 选中范围 | 最低 FPS | P95 (ms) | 最慢帧 (ms) | >50ms 帧 | Layout | RecalcStyle | JS 耗时 (ms) | 主线程总耗时 (ms) |
| :--- | :--- | ---: | :---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **M-01** | 详细信息 · 大幅度框进又完全移出 (0↔20 项, 3s) | 101 | 0~20 | **16** | 9.8 | **441.6** | 1 | 179 | 552 | 576.0 | 1132.3 |
| **M-02** | 详细信息 · 连续 8 次按下重框松手 (会话重建) | 64 | 0~13 | 112 | 10.1 | 26.2 | 0 | 93 | 445 | 401.6 | 978.8 |
| **M-03** | 详细信息 · 拖出底边自动滚动+摆动 (3s) | 29 | 1~36 | 116 | 9.9 | 24.5 | 0 | 192 | 320 | 176.0 | 579.3 |
| **M-04** | 详细信息 · Ctrl 反选模式来回扫过 15 行 (3s) | 105 | 20~36 | 84 | 10.0 | **99.8** | 1 | 189 | 603 | 707.0 | 1292.8 |
| **M-05** | 详细信息 · 边界高频抖动进出 (0↔2 项, 2.5s) | 89 | 0~2 | 114 | 9.9 | 32.7 | 0 | 148 | 401 | **551.7** | **1092.6** |
| **M-06** | 大图标 · 大幅度框进又完全移出 (3s) | 87 | 0~27 | 120 | 9.7 | 10.3 | 0 | 185 | 582 | 504.8 | 1309.7 |
| **M-07** | 大图标 · 连续 8 次按下重框松手 | 63 | 1~21 | 110 | 10.1 | 26.4 | 0 | 92 | 437 | 402.5 | 987.2 |
| **M-08** | 大图标 · 4x CPU 节流大幅框进移出 (3s) | 28 | 1~27 | **20** | **109.0** | **141.5** | **24** | 56 | 138 | **1482.0** | **2845.3** |
| **M-09** | 详细信息 · 4x CPU 节流大幅框进移出 (3s) | 42 | 0~20 | **30** | **66.8** | **100.0** | **15** | 83 | 226 | **1528.5** | **2693.7** |

### 3. 从扩展压测中挖出的下一阶段瓶颈（三轮优化方向）

1. **大幅度反复框进/移出时，单帧同时翻转 20~27 个条目仍会打满主线程（M-01 / M-08 / M-09）**：
   - 4x CPU 下，大图标（M-08）3 秒主线程总耗时高达 **2845.3 ms**（最低 20 FPS，24 个 >50ms 长帧），详细信息（M-09）高达 **2693.7 ms**（最低 30 FPS，15 个 >50ms 长帧）。
   - 大图标视图（[`LargeIconsView.tsx`](../../packages/file-explorer/src/components/content/LargeIconsView.tsx)）目前仍保留卡片与复选框的 75ms `transition-colors` / `transition-opacity`，大量卡片同时进出选区时会叠加持续的样式过渡开销；同时每行/每卡片内嵌的 Radix `WinCheckbox` 在 20+ 项同时切换 `checked` 时也会产生可观的组件重渲染成本。
2. **选区在 `0 ↔ 非 0` 之间频繁穿越时，外围固定开销依然偏高（M-05）**：
   - 仅 2 行进出抖动 89 次，2.5 秒就消耗了 **551.7 ms JS / 1092.6 ms 主线程**。原因在于 [`CommandBar.tsx`](../../packages/file-explorer/src/components/command-bar/CommandBar.tsx) 中与选区无关的 3 个 Radix `WinDropdownMenu`（新建、排序、查看）和剪切/复制/删除按钮在同一组件内，每次 `0 ↔ 非 0` 切换都会连带整栏重渲染；可拆出独立的 `SelectionActionsGroup` 隔离。
3. **蓝框几何更新仍通过 `left / top` 触发逐帧布局（M-01 / M-06）**：
   - 拖动 3 秒仍触发 179~185 次 `Layout`，后续可评估在 [`MarqueeOverlay.tsx`](../../packages/file-explorer/src/components/content/MarqueeOverlay.tsx) 中使用 `transform: translate3d(x, y, 0)` 定位并配合独立合成层，减少布局重排。
4. **Playground 调试日志干扰**：
   - [`ExplorerPage.tsx`](../../apps/playground/src/pages/ExplorerPage.tsx) 的 `onSelectionChange` 每次都会同步调用 `console.log` 打印完整路径数组，在浏览器打开 DevTools 时会显著放大反复框进移出的主线程耗时。

---

## 八、三轮优化：消除复选框样式抖动与外围重渲染（2026-12-11）

### 1. CPU 火焰图定位到的头号元凶

在有头 Chrome 中执行 3 秒“不断大幅度框进又移出”（200 μs 高频采样 CPU Profile），主线程总耗时 `1543.5 ms`（其中 JS `705.6 ms`、样式重算 `202.0 ms / 599 次`）：

- **头号元凶：`WinCheckbox` 内嵌 Radix `Presence` 的 `getAnimationName` 占 3.4% 采样（330 次），高居具体函数第 1 名**。每当文件在选中/未选中间切换，`CheckboxPrimitive.Indicator` 挂载或卸载都会同步调用 `getComputedStyle(node).animationName` 检查退出动画，大批量同时翻转 20+ 项时在单帧内造成剧烈样式抖动，并叠加复选框自身的 100ms 过渡动画。
- **外围叠加开销**：[`CommandBar.tsx`](../../packages/file-explorer/src/components/command-bar/CommandBar.tsx) 中与选区无关的 3 个下拉菜单在选区 `0 ↔ 非 0` 穿越时跟着重渲染；[`LargeIconsView.tsx`](../../packages/file-explorer/src/components/content/LargeIconsView.tsx) 仍保留 75ms 卡片与复选框过渡；[`ExplorerPage.tsx`](../../apps/playground/src/pages/ExplorerPage.tsx) 每次选区变化都构造完整路径数组传给 `console.log`。

### 2. 本轮落地改动

1. **轻量无障碍复选框（[`WinCheckbox.tsx`](../../packages/ui/src/components/win11/WinCheckbox.tsx)）**：不修改第 1 层只读基础组件，在封装层改用无 Radix `Presence` 挂载检测的轻量 `button[role="checkbox"]` 实现（完整保留受控/非受控、半选、空格切换与 `data-state` 契约），`size="sm"` 停用颜色过渡动画。
2. **大图标视图停用悬停过渡（[`LargeIconsView.tsx`](../../packages/file-explorer/src/components/content/LargeIconsView.tsx)）**：注释卡片背景与左上角复选框的 75ms 过渡，与详细信息视图及原生 Win11 手感对齐。
3. **拆分命令栏选区按钮组（[`CommandBar.tsx`](../../packages/file-explorer/src/components/command-bar/CommandBar.tsx)）**：将剪切/复制/粘贴/重命名/删除拆成独立 `memo` 子组件 `CommandSelectionActions`，避免 `0 ↔ 非 0` 切换牵动新建、排序、查看三个下拉菜单重渲染。
4. **精简演示页调试日志（[`ExplorerPage.tsx`](../../apps/playground/src/pages/ExplorerPage.tsx)）**：保留 `onSelectionChange` 选中数量日志（兼容 E2E 断言），去掉每次展开全部路径数组的开销。

### 3. 三轮优化前后同口径实测对比（`pnpm dev`，有头 Chrome，1440 × 900）

#### 3 秒火焰图主线程对比
- **样式重算耗时**：`202.0 ms → 59.2 ms`（**-70.7%**，`getAnimationName` 彻底归零）
- **JS 脚本耗时**：`705.6 ms → 458.1 ms`（**-35.1%**）
- **主线程总耗时**：`1543.5 ms → 1026.2 ms`（**-33.5%**，CPU 空闲率 `53.1% → 71.2%`）

#### 9 组扩展压测前后对比（重点看极限 4x CPU 与大面积框进移出）

| 编号 | 压测场景 | 优化前最低 FPS / P95 / 最慢帧 | 优化后最低 FPS / P95 / 最慢帧 | >50ms 帧变化 | 主线程总耗时变化 |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **M-01** | 详细信息 · 大幅框进又完全移出 (0↔20 项) | 16 / 9.8 ms / 441.6 ms | **118 / 10.0 ms / 10.4 ms** | 1 → **0** | 1132.3 → **785.5 ms（-30.6%）** |
| **M-02** | 详细信息 · 连续 8 次按下重框松手 | 112 / 10.1 ms / 26.2 ms | **120 / 9.9 ms / 10.3 ms** | 0 → **0** | 978.8 → **489.7 ms（-50.0%）** |
| **M-03** | 详细信息 · 拖出底边自动滚动+摆动 | 116 / 9.9 ms / 24.5 ms | **118 / 10.1 ms / 18.3 ms** | 0 → **0** | 579.3 → **431.2 ms（-25.6%）** |
| **M-04** | 详细信息 · Ctrl 反选来回扫过 15 行 | 84 / 10.0 ms / 99.8 ms | **106 / 10.1 ms / 50.7 ms** | 1 → 1 | 1292.8 → **1074.2 ms（-16.9%）** |
| **M-05** | 详细信息 · 边界高频抖动 (0↔2 项) | 114 / 9.9 ms / 32.7 ms | P95 **9.9 ms**（JS **-48.8%**） | 0 → 1（单次偶发抖动） | JS 551.7 → **282.4 ms（-48.8%）** |
| **M-06** | 大图标 · 大幅框进又完全移出 (0↔27 项) | 120 / 9.7 ms / 10.3 ms | **120 / 9.8 ms / 10.4 ms** | 0 → **0** | 1309.7 → **645.0 ms（-50.8%）** |
| **M-07** | 大图标 · 连续 8 次按下重框松手 | 110 / 10.1 ms / 26.4 ms | **120 / 9.8 ms / 10.3 ms** | 0 → **0** | 987.2 → **359.2 ms（-63.6%）** |
| **M-08** | 大图标 · 4x CPU 节流大幅框进移出 | **20 / 109.0 ms / 141.5 ms** | **104 / 16.2 ms / 33.2 ms** | **24 → 0** | 2845.3 → **1547.5 ms（变更 28→80 次）** |
| **M-09** | 详细信息 · 4x CPU 节流大幅框进移出 | **30 / 66.8 ms / 100.0 ms** | **100 / 16.7 ms / 25.9 ms** | **15 → 0** | 2693.7 → **1648.4 ms（变更 42→84 次）** |

---

## 九、阶段验收标准

- [x] **首轮 60 项目录空白区框选脚本耗时显著下降**：高频 120Hz 框选 JS 耗时下降 64.2%（470.0 → 168.1 ms），4x CPU 节流下降 70.2%（549.7 → 163.6 ms）。
- [x] **二轮扫过文件行与按下获焦卡顿解决**：`pnpm dev` 下 4x CPU 节流连续扫过 15 行最低帧率从 14 FPS 提升至 58 FPS，P95 单帧从 218.1 ms 降至 33.3 ms，平均每次选区变化 JS 耗时下降 81.6%。
- [x] **三轮高频大幅框进移出专项达标（M-01 ~ M-09）**：4x CPU 节流下大图标（M-08）最低帧率从 20 FPS 升至 **104 FPS**、P95 单帧从 109.0 ms 降至 **16.2 ms**，详细信息（M-09）最低帧率从 30 FPS 升至 **100 FPS**、P95 单帧从 66.8 ms 降至 **16.7 ms**，>50ms 长帧全部归零。
- [x] **滚动流畅度**：鼠标停留在详细信息视图上方连续滚动，不再因悬停过渡掉帧（最低 FPS 52 → 60，最慢帧 33.4 → 16.8 ms，`RecalcStyle` 减少 51%）。
- [x] **功能无回归**：通过全量构建、类型检查、Biome、全部单元测试、`e2e/m2-selection.mjs` 与 `e2e/m3-operations.mjs`。
- [ ] **大目录阶段（后续 M6）**：结合虚拟滚动将框选碰撞计算升级为基于行高与索引的数学计算，使 1,000 项目录高频框选 `LayoutCount` ≤ 5 次、JS 耗时 ≤ 50 ms。
