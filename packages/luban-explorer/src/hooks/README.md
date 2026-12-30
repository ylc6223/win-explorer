# 交互 Hooks（`hooks/`）

本目录存放 `<LubanFileExplorer />` 跨区域复用的状态组合与交互 Hook，覆盖显示条目合并、实例焦点追踪、键盘导航、空白区拖拽框选、侧边栏调宽和慢速双击重命名。

阅读本文可以快速了解每个 Hook 的职责、它们之间如何配合，以及修改选区和交互逻辑时的注意事项。

---

## 目录里的文件

| 文件 | 职责 | 主要导出 |
| :--- | :--- | :--- |
| `useDisplayedItems.ts` | 统一合并“目录 / 搜索 / 标签筛选”三种显示来源，并提供统一选区读取与大小汇总能力 | `useDisplayedItems`、`useSelectedItems`、`resolveSelectedItems`、`summarizeSelectedItems` |
| `useExplorerActive.ts` | 追踪单个实例是否处于激活焦点状态，以及当前是鼠标操作还是键盘导航 | `useExplorerActive`、`useExplorerActiveSelector`、`ExplorerActiveContext` |
| `useExplorerKeyboard.ts` | 实例级键盘导航与快捷键分发（仅绑定在主内容区容器，不监听全局 `window`） | `useExplorerKeyboard`、`getNextNavigationIndex`、`measureGridColumns` |
| `useLatestRef.ts` | 始终在 ref 中保存最新值，供事件订阅或稳定回调读取，避免重复书写同步样板 | `useLatestRef` |
| `useMarqueeSelection.ts` | 空白区域拖拽框选，复用于五种内容视图，支持修饰键模式、`Esc` 取消恢复与边缘自动滚动 | `useMarqueeSelection`、`rectsIntersect`、`computeMarqueeSelection` |
| `useSidebarResize.ts` | 左侧边栏拖拽调宽，按容器宽度动态限幅（最多占容器 50%），双击分隔线恢复默认宽度 | `useSidebarResize`、`clampSidebarWidth` |
| `useSlowRenameClick.ts` | 管理“单击已选条目名称 500ms 后进入重命名”的定时器，避免与双击打开冲突 | `useSlowRenameClick` |

---

## 关键机制说明

### 1. 显示条目只有一份来源（`useDisplayedItems`）

文件管理器界面上看到的列表可能来自三种模式：当前目录、搜索结果、或按左侧标签筛选出的跨目录文件。

```mermaid
flowchart LR
  Store["core store<br/>当前目录 / 搜索结果"] --> Hook["useDisplayedItems()"]
  Tags["ExplorerTagsContext<br/>标签筛选结果"] --> Hook
  Hook --> Views["列表 / 网格 / 详情视图"]
  Hook --> Status["状态栏与预览面板"]
  Hook --> Ops["键盘导航 / 全选 / 连选"]
```

- 优先级顺序为：**标签筛选 > 搜索结果 > 当前目录**。
- 在标签模式下，显示的条目可能不属于当前打开的目录，因此列表视图、状态栏、预览面板、键盘导航、全选和连选都必须从 `useDisplayedItems()` 读取同一份 `items`，不要在业务组件里各自写 `if (isTagMode)`。
- 读取当前选中的完整条目列表时统一使用 `useSelectedItems()`（底层按当前屏幕显示的条目优先查找，找不到再回退到目录缓存，兼顾分栏视图展开的子列）。统计选中数量与总大小时使用 `summarizeSelectedItems(items)`。
- 搜索出错时，`useDisplayedItems` 会沿用上一次有效列表，避免界面突然闪成空白。

### 2. 高频交互不触发整树重渲染

`useExplorerActive` 和 `useMarqueeSelection` 都采用**外部订阅源 + `useSyncExternalStore`** 模式，而不是直接把高频状态放进 React Context：

- **`useExplorerActive`**：在焦点进入/离开实例、窗口失焦或切换键鼠输入时，直接更新容器上的 `data-active` 和 `data-focus-visible` 属性，并通过 `activeStore` 通知真正订阅了该状态的组件。这样切换焦点不会让整个文件管理器重新渲染。
- **`useMarqueeSelection`**：拖拽过程中，框选矩形坐标保存在 `marqueeStore` 中，只有框选遮罩层自身订阅它；同时在一次拖拽开始时缓存各条目的布局边界，并在 `requestAnimationFrame` 中合并高频 `pointermove` 事件，避免拖动时反复触发强制布局和全表重渲染。

### 3. 键盘事件按实例隔离（`useExplorerKeyboard`）

键盘监听只绑定在当前实例的内容区容器上，绝不绑到全局 `window`，保证同页多实例互不干扰。按下按键时按以下顺序处理：

1. 如果焦点在输入框/可编辑元素内、当前有弹窗打开、或正在行内重命名，直接放行，不拦截。
2. 空格键切换当前焦点项选中（配合 `Shift` 连选）；焦点在按钮或复选框上时留给控件自身处理。
3. 匹配 `@win-explorer/core` 的快捷键映射并分发到统一命令表 `commands[name].run({})`。
4. 处理方向键与 `Home` / `End` 导航：
   - 网格视图通过 `measureGridColumns` 测量当前每行实际列数，计算上下移动的目标索引；
   - 分栏视图委托给 `columnsKeyDownRef` 处理列间切换；
   - `Shift` 连选走 `selectRangeInItems`，按当前屏幕显示顺序计算区间。

---

## 维护时容易踩的坑

- **新增筛选模式时只改 `useDisplayedItems.ts`**：如果后续增加“收藏筛选”或“类型筛选”，请扩展 `useDisplayedItems` 和 `DisplayedItemsMode`，不要在各个视图组件里分散拼接列表。
- **框选结束后的单击误清空**：`useMarqueeSelection` 在拖拽结束后会置位内部标记并安排下一轮重置；列表容器的 `onClick` 空白清空逻辑必须先调用 `consumeJustDragged()`，返回 `true` 时忽略这次点击，否则松手瞬间的 `click` 事件会把刚框选好的项目清空。
- **双击打开与慢速单击重命名冲突**：在条目名称点击回调里调用 `scheduleRename(path)` 后，双击回调里一定要先调用 `cancelPendingRename()`，防止双击进入目录或打开文件后 500ms 才弹出重命名输入框。
- **扩展条目的选区操作**：当显示条目不在 core 当前目录中（如跨目录标签筛选）时，任何连选、全选或批量写操作都应以 `useDisplayedItems().items` 为准，并补充单元测试验证目标路径与屏幕选中项一致。
