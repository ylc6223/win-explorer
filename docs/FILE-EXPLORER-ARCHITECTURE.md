# `@win-explorer/file-explorer` 组件结构与数据流

本文介绍 `@win-explorer/file-explorer` 的整体分层、组件结构、状态与数据流向，以及样式是如何与外部页面隔离的。

> 说明：文中的 Mermaid 图均采用基础纯文本语法与纵向布局，方便在 VS Code、GitHub 和飞书文档中直接预览或导入。

---

## 整体分层与依赖关系

在整个仓库中，`@win-explorer/file-explorer` 属于最上层的业务组件包。它把另外两个基础包组合在一起，对外提供开箱即用的 `<FileExplorer />` 组件：

- **`@win-explorer/core`**：纯 TypeScript 编写的数据和状态引擎，不依赖 React 或浏览器 DOM，负责管理文件目录缓存、导航历史、排序和选中状态。
- **`@win-explorer/ui`**：通用的 Windows 11 风格基础组件库（如按钮、输入框和文件图标），不涉及具体的文件管理器业务。

`<FileExplorer />` 自身不内置假数据，也不使用全局共享的状态。所有文件数据都由外部应用通过 `adapter` 传入。

```mermaid
graph TD
    Host[外部应用] -->|传入 adapter 与主题配置| FE[FileExplorer 根组件]
    FE --> Provider[FinderProvider 状态上下文]
    Provider --> Layout[ExplorerLayout 布局框架]

    Layout --> Areas[周边区域 导航 命令栏 侧边栏 状态栏]
    Layout --> Content[主内容区 ExplorerContent 与 DetailsView]

    Provider -->|createFinderStore| Core[core 状态引擎]
    Areas -->|WinButton 与 WinInput| UI[ui 基础组件库]
    Content -->|FileIcon| UI
    Content -->|useTable| Table[tanstack react-table v9]
```

---

## 组件树与页面布局

`<FileExplorer />` 按照 Windows 11 文件资源管理器的界面划分为四个主要区域：顶部栏（导航栏 + 命令栏）、左侧导航栏、主内容区和底部状态栏。

如果你需要自定义主内容区，可以直接向 `<FileExplorer>` 传入 `children`。组件会保留外围布局和状态上下文，只替换中间的内容区域。

```mermaid
graph TD
    Root[FileExplorer 外层容器] --> Provider[FinderProvider]
    Provider --> Layout[ExplorerLayout]

    Layout --> Header[顶部栏 header]
    Layout --> Body[中部工作区]
    Layout --> Status[底部状态栏 StatusBar]

    Header --> Nav[NavigationBar 高度 49px]
    Header --> Cmd[CommandBar 高度 46px]

    Body --> Side[SidebarNav 宽度 154px]
    Body --> Main[主内容区 main]

    Main -->|默认渲染| Content[ExplorerContent]
    Main -->|传入自定义内容| Slot[children]

    Content --> States[加载中 出错重试 空文件夹]
    Content --> Details[DetailsView 详细信息视图]
    Content --> Large[LargeIconsView 大图标视图]
    Details --> Format[formatters 格式化日期 大小 类型]
```

---

## 状态管理与数据流向

为了让页面中可以同时放置多个互不干扰的文件管理器，也为了避免不必要的重新渲染，`FinderProvider` 内部把三个职责不同的 Provider 组合在了一起：

```tsx
<FinderProvider ...>              // 包内统一入口（本身不存状态）
  <FinderStoreProvider ...>       // 负责核心数据 store 与生命周期
    <ExplorerViewProvider ...>    // 负责视图模式（details / large-icons）
      <ExplorerEventsProvider ...> // 负责外部事件回调（onOpenFile 等）
        {children}
      </ExplorerEventsProvider>
    </ExplorerViewProvider>
  </FinderStoreProvider>
</FinderProvider>
```

> 说明：包入口 `src/index.tsx` 对外只暴露 `<FileExplorer />` 与相关类型，不公开内部 `FinderProvider` 与 Store Hooks；外部使用方只需渲染 `<FileExplorer />` 并通过 Props 或后续 `ref` 句柄交互。

这几层 Provider 的职责划分如下：

1. **`FinderStoreProvider`（核心数据层，`FinderStoreContext`）**  
   负责保存文件系统相关的状态，例如当前路径、目录缓存、加载状态、排序规则和选中项。每个 `<FileExplorer />` 实例在首次挂载时调用 `createFinderStore`（配置 `autoLoad: false`、`autoWatch: false`、`disposeAdapter: false`）纯构造一份独立的 Zustand store，避免渲染阶段触发副作用；真正挂载后由 `useEffect` 对称调用 `store.start()` 与 `store.destroy()`，天然兼容 React 严格模式，也不会在卸载时替宿主销毁外部传入的 `adapter`。
   - `adapter` 与 `initialPath` 均仅在首次挂载时生效；如需切换数据源或重置实例，统一通过变更组件 `key` 实现；
   - 子组件通过 `useFinderStore(selector)`（底层使用 React 原生的 `useSyncExternalStore`）只订阅自己需要的那部分数据；
   - 需要修改状态或执行操作时，通过 `useFinderStoreApi()` 直接调用 store 的方法。

2. **`ExplorerViewProvider`（视图展示态层，`ExplorerViewContext`）**  
   只负责管理视图模式 `viewMode`（支持受控与非受控两种用法），并在切换到相同值时跳过冗余回调。排序状态参与核心列表计算，因此留在 `@win-explorer/core`；视图模式属于纯界面展示切换，由这一层单独维护。

3. **`ExplorerEventsProvider`（外部事件层，`ExplorerEventsContext`）**  
   专门承接宿主传入的交互回调（目前为 `onOpenFile`，后续 M5 的 `onNavigate` / `onSelectionChange` / `onError` 也归属此层）。Context 里只放一个引用永不变化的调度对象，内部通过 `ref` 读取最新回调，既不会因宿主传内联函数触发重渲染，也不会受 `viewMode` 切换牵连。

4. **`FinderProvider`（包内统一组合入口）**  
   本身不维护任何状态，只负责接收参数并分别交给上面三个独立的 Provider。

> 注意：三层子 Provider 彼此独立，内层不会读取外层的 `store`。代码里写成嵌套结构，只是为了让最里面的业务组件可以按需访问不同的 Context 通道（例如 `NavigationBar` 只读 `store`，而 `ExplorerContent` 会同时读取 `store` 和 `viewMode`）。

### 为什么要按变化频率拆成多层 Provider？

这取决于 React Context 的更新机制：**只要某个 Context 的 `value` 发生变化，所有读取了这个 Context 的组件都会跟着重新渲染，即使它们根本没用到发生变化的字段。**

- 如果把 `store`、`viewMode` 和外部回调塞进同一个 Context，每次切换视图模式（`viewMode` 变化）都会生成新的 `value` 对象，导致只关心 `store` 或只触发事件的组件也被迫重新渲染。
- 拆开后，切换 `viewMode` 只会影响读取了 `ExplorerViewContext` 的组件（如 `ExplorerContent` 和状态栏视图按钮），只订阅 `FinderStoreContext` 或 `ExplorerEventsContext` 的组件完全不受影响；同时“数据引擎生命周期”、“视图展示态”和“宿主事件”各司其职，后续扩展也更清晰。

### 新的状态或配置应该放进哪一层？

后续扩展功能时，可以按下面四条原则判断该放在哪里：

| 状态类型 | 归属位置 | 典型例子 | 原因 |
| :--- | :--- | :--- | :--- |
| 文件管理核心数据与操作 | `@win-explorer/core`（由 `FinderStoreProvider` 管理） | 当前路径、目录缓存、加载状态、排序规则、选中项、导航历史 | 不依赖 React 也能独立描述，不同视图（如列表和大图标）需要共享同一份数据 |
| React 界面展示态 | `ExplorerViewContext`（由 `ExplorerViewProvider` 管理） | 视图模式 `viewMode` | 属于纯界面展示切换，需要支持受控与非受控 |
| 宿主交互事件回调 | `ExplorerEventsContext`（由 `ExplorerEventsProvider` 管理） | `onOpenFile` 及后续 `onNavigate` / `onSelectionChange` / `onError` | 引用需要保持永久稳定，且不能被界面展示态变化连带重渲染 |
| 纯视觉主题与尺寸外观 | 根容器 `data-*` 属性（不走 Context） | `theme`、`material`、`density` | 直接通过 CSS 变量生效，切换时不需要触发 React 重新渲染 |

### `useFinderStore` 与 `useFinderStoreApi` 怎么选？

这两个 Hook 都来自 `FinderStoreContext`，区别在于**会不会触发组件重新渲染**：

- **`useFinderStore(selector)`：订阅数据，用于渲染界面**  
  底层基于 React 原生的 `useSyncExternalStore`。只要 `selector` 返回的值变了，组件就会重新渲染。凡是要把数据显示在页面上的场景（例如显示面包屑、文件列表、选中数量），都用它。
- **`useFinderStoreApi()`：获取 store 对象本身，不会触发重新渲染**  
  它返回的不是某一时刻的数据快照，而是持续存活的 `store` 对象本身（引用始终不变），上面提供 `getState()`、`subscribe()` 等方法。适合以下场景：
  - **在事件回调里按需读取最新值并执行操作**：比如点击列头排序或点击工具栏按钮时，用 `storeApi.getState()` 拿到点击那一刻的最新数据，再调用 `setSort()` 等方法。这样既不会让组件为了点击操作去额外订阅状态，也能让 `useCallback` 只依赖稳定的 `storeApi`，避免反复重建回调。
  - **只触发动作、不展示状态的组件**：比如“刷新”按钮只需要在点击时调用 `storeApi.getState().refresh()`，完全不需要订阅 store 变化。
  - **在 `useEffect` 里手动监听变化**：需要执行不走 React 渲染的命令式处理（例如切换目录后把列表滚动条回到顶部）时，可以直接调用 `storeApi.subscribe(...)`。

> 简单记法：要把数据画到页面上，用 `useFinderStore`；只在点击事件或副作用里临时取最新值、调方法或手动监听，用 `useFinderStoreApi`。

四周各个区域组件之间**不互相传递 props**，而是各自通过 Hook 从这三层 Context 读取数据或发起操作。

```mermaid
graph TD
    Provider[FinderProvider 包内统一入口] --> StoreCtx[FinderStoreContext 稳定的 store 引用]
    Provider --> ViewCtx[ExplorerViewContext 视图模式]
    Provider --> EventsCtx[ExplorerEventsContext 稳定事件调度]

    Adapter[外部传入的 adapter] -->|首次挂载纯构造| Create[createFinderStore]
    Create --> StoreCtx
    Mount[Effect 挂载与卸载] -.->|start 与 destroy 对称管理| StoreCtx

    StoreCtx -->|useSyncExternalStore 按需订阅| SubNav[NavigationBar 与 SidebarNav]
    StoreCtx -->|useSyncExternalStore 按需订阅| SubMain[ExplorerContent 与 DetailsView]
    StoreCtx -->|useSyncExternalStore 按需订阅| SubStatus[StatusBar]

    ViewMode[viewMode 受控或非受控] --> ViewCtx
    ViewCtx -->|useFinderViewMode| SubMain
    OpenFile[onOpenFile 通过 ref 保持永久稳定] --> EventsCtx
    EventsCtx -->|useFinderOpenFile| SubMain
```

---

## 示例：点击列头排序时发生了什么

以“详细信息”视图中点击列头排序为例，可以看到一次完整的单向数据流是如何运转的：

1. 用户点击 `DetailsView` 的列头（例如“修改日期”）。
2. `DetailsView` 计算出下一次的排序方向，通过 `useFinderStoreApi()` 调用 `storeApi.getState().setSort(...)`，把新的排序规则交给 `@win-explorer/core`。
3. Store 更新后，只会通知订阅了相关数据的组件：
   - `ExplorerContent` 订阅了排序后的文件列表，于是重新计算并把新的 `items` 传给 `DetailsView`；
   - `DetailsView` 订阅了当前排序状态 `sort`，同步更新表头的排序箭头和 `aria-sort` 属性；
   - 导航栏、侧边栏和状态栏没有订阅排序状态，因此不会重新渲染。

> 提示：`DetailsView` 开启了 `manualSorting: true`。也就是说，TanStack Table 只负责管理列定义和表格渲染，真正的排序逻辑统一放在 `@win-explorer/core` 中，这样之后切到大图标视图时也能复用同一套排序结果。

```mermaid
sequenceDiagram
    participant U as 用户
    participant D as DetailsView
    participant S as FinderStore
    participant C as ExplorerContent

    U->>D: 点击列头 如修改日期
    D->>D: 计算下一排序方向
    D->>S: 调用 storeApi.setSort
    S-->>C: 通知订阅者状态已更新
    C->>C: 重新获取排序后的文件列表
    C->>D: 传入新的 items 重新渲染
```

---

## 样式隔离与主题切换

为了防止组件样式和外部项目的 CSS 互相影响，`@win-explorer/file-explorer` 采用以下隔离方式：

- 所有 Tailwind v4 工具类都带有 `we:` 前缀，且关闭了全局样式重置，只会在最外层 `.we-root` 容器内生效；业务方只需引入一行 `@win-explorer/file-explorer/styles.css`，产物顶部会自动通过 `@import` 引入 `@win-explorer/ui/styles.css`。
- `theme`（浅色/深色）、`material`（Mica 渐变/纯色）和 `density`（常规/紧凑）直接以 `data-*` 属性写在根 `<div>` 上，通过 CSS 变量向内生效（其中 `dark` 变体只响应 `data-theme="win11-dark"`，不受宿主页面 `.dark` 类影响）。切换主题或紧凑模式时，不需要通过 React Context 向下传递，也没有额外的渲染开销。
- 搜索框等局部区域使用 CSS 容器查询（`100cqi`），会根据文件管理器自身宽度自动缩放，而不依赖整个浏览器窗口的宽度。

```mermaid
graph TD
    Host[外部页面样式] -.->|通过 we 前缀相互隔离| Root[div.we-root.we-explorer]

    Root --> Theme[data-theme light 或 dark]
    Root --> Mat[data-material mica 或 solid]
    Root --> Den[data-density normal 或 compact]

    Theme --> UIStyle[ui 主题颜色与圆角变量]
    Mat --> UIStyle
    Den --> ExpStyle[explorer.css 布局尺寸与容器查询]
    Theme --> ExpStyle
```

---

## 源码目录说明

| 文件 | 作用 | 目前已实现 | 后续计划 |
| :--- | :--- | :--- | :--- |
| [index.tsx](../packages/file-explorer/src/index.tsx) | 组件包入口 | 只对外导出 `<FileExplorer />` 与相关类型；渲染外层样式隔离容器，挂载主题、材质与密度属性 | M5：补充面向业务集成的扩展 props 与 `ref` 句柄 |
| [FinderProvider.tsx](../packages/file-explorer/src/context/FinderProvider.tsx) | 上下文统一入口 | 组合 `FinderStoreProvider`、`ExplorerViewProvider` 与 `ExplorerEventsProvider`，对外提供单一 `<FinderProvider />` | M5：配合新增配置扩展参数 |
| [FinderStoreContext.tsx](../packages/file-explorer/src/context/FinderStoreContext.tsx) | 核心数据上下文 | 为每个实例创建独立的 store、严格模式下安全释放资源，提供 `useFinderStoreApi` 和 `useFinderStore` | 保持只放稳定的 store 引用，不混入界面状态 |
| [ExplorerViewContext.tsx](../packages/file-explorer/src/context/ExplorerViewContext.tsx) | 视图模式上下文 | 管理受控/非受控的 `viewMode`，提供 `useFinderViewMode` | M5：按需扩展视图配置 |
| [ExplorerEventsContext.tsx](../packages/file-explorer/src/context/ExplorerEventsContext.tsx) | 外部事件上下文 | 接收宿主传入的 `onOpenFile` 回调并保持引用稳定，提供 `useFinderOpenFile` | M5：补充 `onNavigate`、`onSelectionChange`、`onError` |
| [context/index.ts](../packages/file-explorer/src/context/index.ts) | 上下文目录出口 | 统一导出包内业务组件使用的 `FinderProvider`、类型定义和 Context Hooks | 随新增 Context 同步补充 |
| [ExplorerLayout.tsx](../packages/file-explorer/src/components/ExplorerLayout.tsx) | 页面四区域布局 | 组合顶部栏、左侧栏、主内容区（支持 `children` 替换）和底部状态栏 | M4：完善窄屏下的自适应布局 |
| [NavigationBar.tsx](../packages/file-explorer/src/components/navigation/NavigationBar.tsx) | 顶部导航与地址栏 | 实现后退/前进/上一级/刷新按钮与禁用态、基于 `WinBreadcrumb` 的可点击面包屑，以及搜索框提示文案 | M4：支持地址栏输入、面包屑下拉菜单和搜索 |
| [CommandBar.tsx](../packages/file-explorer/src/components/command-bar/CommandBar.tsx) | 顶部命令栏 | 渲染 Win11 风格的按钮分组、尺寸和分隔线 | M3：接入新建、剪切/复制/粘贴、重命名、删除、排序和查看菜单 |
| [SidebarNav.tsx](../packages/file-explorer/src/components/sidebar/SidebarNav.tsx) | 左侧导航栏 | 展示快速访问列表，并根据当前路径高亮对应项 | M4：支持点击跳转、多级目录树展开和懒加载；M5：支持业务自定义入口 |
| [ExplorerContent.tsx](../packages/file-explorer/src/components/content/ExplorerContent.tsx) | 主内容区分发组件 | 处理加载中、出错重试和空文件夹状态，按当前 `viewMode` 渲染详细信息或大图标视图 | M2：补充框选和键盘导航容器 |
| [DetailsView.tsx](../packages/file-explorer/src/components/content/DetailsView.tsx) | 详细信息表格视图 | 使用 TanStack Table v9 渲染四列表格，支持表头排序、双击进入/打开与空目录保留表头 | M2：选中、框选与键盘导航；M6：列宽拖拽和虚拟滚动 |
| [LargeIconsView.tsx](../packages/file-explorer/src/components/content/LargeIconsView.tsx) | 大图标网格视图 | 渲染 `64px` 图标与自动换行文件名，共享同一份排序结果，支持双击进入/打开 | M2：选中、框选与键盘导航 |
| [formatters.ts](../packages/file-explorer/src/components/content/formatters.ts) | 文本格式化工具 | 提供 Win11 中文风格的类型名称、24 小时制修改日期和文件大小格式化函数（含单元测试） | 按需补充更多文件扩展名映射 |
| [StatusBar.tsx](../packages/file-explorer/src/components/status-bar/StatusBar.tsx) | 底部状态栏 | 显示当前目录的项目总数与加载状态，右下角按钮支持切换详细信息与大图标视图 | M2：显示已选择项目数与合计大小 |
| [explorer.css](../packages/file-explorer/src/styles/explorer.css) | 布局尺寸与样式变量 | 定义基于 Win11 实测的尺寸变量、浅深色底色、紧凑模式样式和搜索框 `100cqi` 宽度规则 | 随新视图和浮层组件持续补充 |
