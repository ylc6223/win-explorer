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

## 六、后续大目录阶段验收标准（优先级 3 预留）

- [x] **首轮 60 项目录框选脚本耗时显著下降**：高频 120Hz 框选 JS 耗时下降 64.2%（470.0 → 168.1 ms），4x CPU 节流下降 70.2%（549.7 → 163.6 ms）。
- [x] **滚动流畅度**：鼠标停留在详细信息视图上方连续滚动，不再因悬停过渡掉帧（最低 FPS 52 → 60，最慢帧 33.4 → 16.8 ms，`RecalcStyle` 减少 51%）。
- [x] **功能无回归**：通过 `pnpm -r test` 与 `e2e/m2-selection.mjs`。
- [ ] **大目录阶段（后续 M6）**：结合虚拟滚动落地坐标缓存与行级记忆化，使 1,000 项目录高频框选 `LayoutCount` ≤ 5 次、JS 耗时 ≤ 50 ms。
