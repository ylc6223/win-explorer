# `context/` 目录说明

本目录负责管理单个 `<FileExplorer />` 实例的内部上下文，让导航栏、侧边栏、内容区和状态栏可以各自按需读取数据或触发操作，不需要一层层传递 props。读完这篇说明，你可以快速了解每个文件的职责、它们之间的关系，以及以后新增状态或回调时应该放进哪一层。

> 注意：本目录属于 `@win-explorer/file-explorer` 的内部实现。外部使用者只需要渲染 `<FileExplorer />` 并传入 props，不需要直接引入这里的 Provider 或 Hook。

---

## 整体结构与文件关系

每个 `<FileExplorer />` 都会渲染一个 `<FinderProvider>`，它本身不存状态，而是把三个职责独立的 Provider 组合在一起：

```tsx
<FinderProvider ...>               // 统一入口（只负责组装，不存状态）
  <FinderStoreProvider ...>        // 1. 核心数据 store（路径、文件列表、排序、选中等）
    <ExplorerViewProvider ...>     // 2. 界面视图模式（details / large-icons）
      <ExplorerEventsProvider ...> // 3. 外部事件回调（onOpenFile 等）
        {children}
      </ExplorerEventsProvider>
    </ExplorerViewProvider>
  </FinderStoreProvider>
</FinderProvider>
```

> 提示：这三个子 Provider 虽然写成嵌套结构，但彼此完全独立，内层不会读取外层的 `store`。写成嵌套只是为了让里面的业务组件能够同时访问三条 Context 通道；实际用哪一条，由各个子组件自己决定。

```mermaid
graph TD
    Entry[index.ts 目录统一出口] --> FP[FinderProvider.tsx 组合入口]
    Entry --> StoreHook[useFinderStore 与 useFinderStoreApi]
    Entry --> ViewHook[useFinderViewMode]
    Entry --> EventHook[useFinderOpenFile]

    FP --> StoreCtx[FinderStoreContext.tsx 核心数据与生命周期]
    FP --> ViewCtx[ExplorerViewContext.tsx 视图模式]
    FP --> EventCtx[ExplorerEventsContext.tsx 外部事件回调]

    StoreCtx --> StoreHook
    ViewCtx --> ViewHook
    EventCtx --> EventHook
```

---

## 为什么拆成三层，而不是合在一个 Context 里？

这取决于 React Context 的更新机制：**只要某个 Context 的 `value` 变了，所有读取了这个 Context 的组件都会跟着重新渲染，哪怕它们根本没用到发生变化的字段。**

如果把 `store`、`viewMode` 和外部回调函数都塞进同一个对象里：

- 每次切换视图模式，都会生成新的 `value`，导致只关心文件数据的导航栏、侧边栏也跟着重新渲染；
- 宿主组件每次重新渲染传入内联函数（例如 `onOpenFile={(item) => ...}`）时，也会带着整棵子树一起更新。

按变化频率拆成三层后，这三类东西就互不影响了：

1. **核心数据层（`FinderStoreContext`）**：放进 Context 的是 `store` 实例本身，整个生命周期内引用不变。组件通过 `useFinderStore(selector)` 精准订阅自己关心的字段，只有返回值变化时才更新。
2. **视图模式层（`ExplorerViewContext`）**：只有切换 `details` / `large-icons` 时才会变化，只影响内容区和状态栏的视图切换按钮。
3. **外部事件层（`ExplorerEventsContext`）**：Context 里放的是一个引用永远不变的调度对象，内部通过 `ref` 读取最新回调，既不受宿主内联函数影响，也不受视图切换影响。

---

## 目录中各文件的职责

| 文件 | 角色 | 主要职责与对外提供的内容 |
| :--- | :--- | :--- |
| [FinderProvider.tsx](./FinderProvider.tsx) | 组合入口 | 接收 `<FileExplorer />` 传下来的参数，分别交给下面三个独立的 Provider。 |
| [FinderStoreContext.tsx](./FinderStoreContext.tsx) | 核心数据层 | 创建当前实例独享的 `@win-explorer/core` store 并管理挂载与卸载；导出 `useFinderStore` 和 `useFinderStoreApi`。 |
| [ExplorerViewContext.tsx](./ExplorerViewContext.tsx) | 视图展示层 | 管理 `viewMode` 的受控与非受控状态；导出类型 `ExplorerViewMode` 和 `useFinderViewMode`。 |
| [ExplorerEventsContext.tsx](./ExplorerEventsContext.tsx) | 外部事件层 | 承接宿主传入的交互回调（目前是 `onOpenFile`），保持回调引用稳定；导出 `useFinderOpenFile`。 |
| [index.ts](./index.ts) | 内部出口 | 统一导出包内业务组件真正需要的 `FinderProvider`、类型和 4 个 Hook，不把三个内部子 Provider 散开暴露。 |
| [FinderProvider.test.tsx](./FinderProvider.test.tsx) | 单元测试 | 验证漏包 Provider 报错、渲染阶段不发请求、多实例相互隔离、受控视图优先级与事件回调触发。 |

### 几个容易忽略的实现细节

#### 1. `FinderStoreContext.tsx` 的生命周期为什么这样写？
- **渲染阶段不发请求**：通过 `useState(() => createFinderStore({ ..., autoLoad: false, autoWatch: false, disposeAdapter: false }))` 只在内存中构造 store，不会在渲染阶段触发网络请求或监听订阅。
- **挂载后对称启动与清理**：真正挂载后再在 `useEffect` 里调用 `store.start()`，卸载时调用 `store.destroy()`。这样在开发环境的 React 严格模式（挂载 → 卸载 → 再挂载）下也能正常恢复，不会留下孤儿监听。
- **不替宿主销毁 `adapter`**：`adapter` 是外部创建并传入的，宿主可能会在切 Tab 或多实例之间复用它，因此构造时显式传了 `disposeAdapter: false`，遵守“谁创建谁销毁”。
- **切换数据源统一改 `key`**：`adapter` 和 `initialPath` 都只在首次挂载时生效。开发环境下如果检测到 `adapter` 引用变了，会在控制台打印提醒，引导通过修改组件 `key` 来重置实例。

#### 2. `useFinderStore` 和 `useFinderStoreApi` 怎么选？
- **要把数据画在界面上，用 `useFinderStore(selector)`**：底层基于 `useSyncExternalStore`，只有 `selector` 返回值变化时组件才重新渲染。注意 `selector` 应该返回原始字段或带缓存的 selector（如 `selectChildren`、`selectBreadcrumbs`），不要直接返回每次都新建的对象或数组。
- **只在事件或副作用里取最新值、调方法，用 `useFinderStoreApi()`**：它返回引用始终不变的 `store` 对象本身，不会触发组件重新渲染。比如点击表头排序或点击刷新按钮时，在点击处理函数里通过 `storeApi.getState().refresh()` 执行操作即可。

#### 3. 为什么排序放在 `core`，而视图模式放在 `ExplorerViewContext`？
- 排序（`sort`）会参与核心列表数据的计算，而且详细信息视图和大图标视图要共享同一份排序结果，所以留在 `@win-explorer/core`；
- 视图模式（`viewMode`）只决定界面长什么样，不改变底层数据，因此由 React Context 单独管理，同时支持受控（`viewMode` + `onViewModeChange`）和非受控（`defaultViewMode`）两种用法。切换到与当前相同的模式时，会直接跳过，不会重复触发 `onViewModeChange`。

---

## 实际运转示例

### 场景 1：点击状态栏切换到“大图标”视图
1. 用户点击状态栏的“大图标”按钮，组件通过 `useFinderViewMode()` 调用 `setViewMode("large-icons")`。
2. `ExplorerViewProvider` 更新当前视图模式，并通知外部传入的 `onViewModeChange("large-icons")`。
3. 只有读取了 `ExplorerViewContext` 的组件（状态栏按钮和 `ExplorerContent`）会重新渲染；导航栏、侧边栏和只读取事件的组件完全不受影响。

### 场景 2：在列表里双击一个普通文件
1. 视图组件在初始化时通过 `useFinderOpenFile()` 拿到一个引用固定的 `openFile` 函数。
2. 用户双击 `报告.pdf` 时，视图组件直接调用 `openFile(item)`。
3. `ExplorerEventsProvider` 通过内部 `ref` 读取宿主最新传入的 `onOpenFile` 并执行；如果宿主没有传 `onOpenFile`，调用会安全忽略，视图组件里不需要到处判空。

---

## 后续扩展：新状态或回调该放哪一层？

| 你要加的东西 | 应该放哪里 | 典型例子 |
| :--- | :--- | :--- |
| 与文件系统或列表计算相关的数据和操作 | `@win-explorer/core`（经 `FinderStoreContext` 读取） | 选中项、目录树展开状态、搜索词、剪贴板、排序与筛选 |
| 只影响界面展示的交互状态 | `ExplorerViewContext`（或更近的局部组件） | 视图模式 `viewMode` |
| 宿主传入的业务回调 | `ExplorerEventsContext` | `onOpenFile`、`onSelectionChange`，以及后续的 `onNavigate` |
| 错误上报与宿主 `onError` | `errors/ExplorerErrorContext`（`reportError`） | store 报错、操作失败、搜索失败、渲染出错 |
| 纯样式与外观切换 | 根容器 `data-*` 属性（不走 Context） | `theme`、`material`、`density` |
