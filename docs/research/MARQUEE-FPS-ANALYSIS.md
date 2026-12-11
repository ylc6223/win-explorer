# 框选拖拽帧率排查与优化方案报告

> 记录时间：2026-12-11
> 适用范围：`@win-explorer/file-explorer` 详细信息视图（`DetailsView`）与大图标视图（`LargeIconsView`）拖拽框选（Marquee）交互
> 关联文档：[文件管理器流畅度验收清单](../specs/EXPLORER-PERFORMANCE.md) · [流畅度自动化测速任务单](./EXPLORER-PERFORMANCE-AUTOMATION.md)

---

## 一、问题现象

在 Playground（`pnpm dev` 开发模式）中持续拖动框选文件时，通过顶栏实时帧率指示器观测到页面帧率明显下降，最低跌至 **10 FPS 以下**，拖动蓝框和高亮反馈不够跟手。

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
2. **详细信息视图明显重于大图标视图**：同样约 135 次移动，详细信息视图的 JS 脚本耗时是大图标视图的 **5.7 倍**（227.8 ms vs 39.7 ms），强制布局次数是 **9.4 倍**（150 次 vs 16 次）。
3. **开发模式下会进一步放大至 10 FPS 以下**：上表数据基于生产构建；日常 `pnpm dev` 使用的是 React 开发模式且开启了 `<StrictMode>` 双重渲染，渲染开销通常是生产构建的 5~8 倍，再叠加高刷新率鼠标/触控板（120Hz+）的 `pointermove` 频率，单帧耗时极易突破 100 ms，导致帧率掉到 10 FPS 以下。

---

## 三、根因分析

### 1. 蓝框坐标存放在视图组件状态中，且未按帧合并事件（主要瓶颈）

- 在 [`useMarqueeSelection.ts`](../../packages/file-explorer/src/hooks/useMarqueeSelection.ts) 中，蓝框矩形 `marqueeRect` 通过 `useState` 维护，并直接返回给 [`DetailsView.tsx`](../../packages/file-explorer/src/components/content/DetailsView.tsx) 与 [`LargeIconsView.tsx`](../../packages/file-explorer/src/components/content/LargeIconsView.tsx)。
- 每次触发 `pointermove` 事件时，代码都会同步调用 `setMarqueeRect({ left, top, width, height })`，既没有用 `requestAnimationFrame` 按刷新率合帧，也没有将蓝框更新与列表本体隔离。
- 结果是：**即使鼠标移动过程中选中的文件集合完全没有变化，每挪动 1 像素也会触发整个 `DetailsView` 重渲染**（包括 `@tanstack/react-table` 的 `useTable`、60 行 × 4 列共 240 个单元格、60 个 `WinCheckbox` 以及 60 个 `FileIcon`）。

### 2. 每次移动全量读取 DOM 几何尺寸，触发连续强制同步回流

- 在 [`useMarqueeSelection.ts`](../../packages/file-explorer/src/hooks/useMarqueeSelection.ts) 的 `updateSelectionFromPointer` 中，每次移动都会执行：
  1. `container.getBoundingClientRect()` 与表头高度测量；
  2. `container.querySelectorAll(itemSelector)` 遍历全部列表项；
  3. 对每一项逐一调用 `el.getBoundingClientRect()` 计算碰撞。
- 由于前一次 `setMarqueeRect` 刚修改了 DOM 样式，紧接着在下一轮事件中又同步读取所有元素的几何位置，浏览器被迫立刻执行样式重算与强制布局（Layout Thrashing）。实测 138 次移动就触发了 150 次强制布局。

### 3. 选区变化时整表重渲染，缺少行级记忆化

- 当框选区域扫过文件导致 `selectedPaths` 增减 1 项时，`DetailsView` 和 `LargeIconsView` 会重新渲染当前目录的全部条目，而不是只更新选中状态实际发生变化的 1~2 行。目录条目增多后（如 1,000 项），这一问题会成倍放大。

---

## 四、后续优化迭代方案

### 方案 A：框选热路径解耦与合帧（优先实施，改动集中）

1. **蓝框脱离列表组件的 React 状态**
   - `MarqueeOverlay` 改为由 `useMarqueeSelection` 直接通过 DOM `ref` 更新位置与尺寸（优先使用 `transform: translate3d(...)` + 宽高或直接写 `style`），或者抽成独立订阅的轻量浮层，不再把 `marqueeRect` 放进 `DetailsView` / `LargeIconsView` 的组件 state。
2. **`pointermove` 按 `requestAnimationFrame` 合帧**
   - `pointermove` 仅记录最新指针坐标，通过 `requestAnimationFrame` 确保每个渲染帧最多执行一次蓝框更新与碰撞计算，避免 120Hz~240Hz 鼠标事件在单帧内重复计算。
3. **拖拽会话内缓存条目坐标，消除逐帧 DOM 测量**
   - 在按下鼠标进入框选状态时（以及容器滚动/尺寸变化时），一次性采集所有条目相对内容区的 `{ path, left, top, right, bottom }` 坐标快照。
   - 拖动期间直接在内存数组中做矩形相交判断，不再调用 `querySelectorAll` 与逐行 `getBoundingClientRect()`。

**预期效果**：拖动期间 `LayoutCount` 从数百次降到 1~2 次；选中集合未变化时零 React 重渲染。

### 方案 B：列表项行级隔离（在方案 A 基础上推进，推荐完整落地）

1. 将 `DetailsView` 的单行渲染拆分为 `React.memo` 子组件（如 `DetailsRow`），仅接收该行相关的原始字段与布尔状态（`selected`、`focused`、`isEditing`、`isCut` 等），并稳定事件回调引用。
2. 将 `LargeIconsView` 的单卡片拆分为 `React.memo` 子组件（如 `LargeIconCard`），保持同样的按需更新粒度。
3. 结合 `docs/specs/EXPLORER-PERFORMANCE.md` 中的 60 项与 1,000 项场景做回归对比，为 M6 大目录虚拟滚动打好基础。

**预期效果**：框选扫过文件时，仅重渲染选中状态发生变化的 1~2 行，60 项和开发模式下均可稳定流畅。

---

## 五、后续迭代验收标准

优化完成后，按以下指标复测确认：

- [ ] **生产构建 · 详细信息视图（60 项）**：3 秒高频 120Hz 框选，`LayoutCount` ≤ 5 次，JS 脚本耗时从 470 ms 降至 50 ms 以内。
- [ ] **开发模式（`pnpm dev`）**：在真实浏览器持续拖动框选，顶栏 `FpsMeter` 稳定接近屏幕刷新率，无跌破 30 FPS 或超过 100 ms 的明显卡顿帧。
- [ ] **功能无回归**：通过 `pnpm test` 与 `pnpm test:e2e`（含 `e2e/m2-selection.mjs` 中普通框选、Ctrl/Shift 修饰键框选、Esc 取消与边缘自动滚动用例）。
