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

    Content --> States[加载中 出错 空文件夹]
    Content --> Details[DetailsView 详细信息视图]
    Details --> Format[formatters 格式化日期 大小 类型]
```

---

## 状态管理与数据流向

为了让页面中可以同时放置多个互不干扰的文件管理器，也为了避免不必要的重新渲染，`FinderProvider` 内部把两个职责不同的 Provider 组合在了一起：

```tsx
<FinderProvider ...>            // 对外的统一入口（本身不存状态）
  <FinderStoreProvider ...>     // 负责核心数据 store
    <ExplorerViewProvider ...>  // 负责界面状态和外部回调
      {children}
    </ExplorerViewProvider>
  </FinderStoreProvider>
</FinderProvider>
```

> 说明：包入口 `src/index.tsx` 只对外导出 `FinderProvider`。外部使用方只需要挂载一个 `<FinderProvider>`，不需要关心内部拆了几层。

这三个 Provider 的职责划分如下：

1. **`FinderStoreProvider`（核心数据层，`FinderStoreContext`）**  
   负责保存文件系统相关的状态，例如当前路径、目录缓存、加载状态、排序规则和选中项。每个 `<FileExplorer />` 实例都会调用 `createFinderStore` 创建一份独立的 Zustand store，并在组件卸载时安全释放（兼容 React 严格模式下的重复挂载）。
   - 子组件通过 `useFinderStore(selector)`（底层使用 React 原生的 `useSyncExternalStore`）只订阅自己需要的那部分数据；
   - 需要修改状态或执行操作时，通过 `useFinderStoreApi()` 直接调用 store 的方法。
   - 放进 Context 的是 store 实例本身，只要 `adapter` 不变，引用就不会变化。

2. **`ExplorerViewProvider`（界面状态与回调层，`ExplorerViewContext`）**  
   负责管理纯界面相关的状态和外部回调函数，目前包括：
   - 视图模式 `viewMode`（支持受控与非受控两种用法）；
   - 打开普通文件的回调 `onOpenFile`。
   - 外部传入的回调函数（`onViewModeChange`、`onOpenFile`）会通过 `ref` 保持稳定引用，避免外部组件每次重新渲染传入内联箭头函数时触发多余更新。

3. **`FinderProvider`（统一组合入口）**  
   本身不维护任何状态，只负责接收外部参数并分别交给 `FinderStoreProvider` 和 `ExplorerViewProvider`。

### 为什么要拆成两个 Provider，而不是合在一个里面？

这取决于 React Context 的更新机制：**只要某个 Context 的 `value` 发生变化，所有读取了这个 Context 的组件都会跟着重新渲染，即使它们根本没用到发生变化的字段。**

- 如果把 `store`、`viewMode` 和回调都塞进同一个 Context，每次切换视图模式（`viewMode` 变化），都会生成新的 `value` 对象，导致只关心 `store` 的导航栏、侧边栏等组件也被迫重新渲染。
- 拆成两层后，切换 `viewMode` 只会影响读取了 `ExplorerViewContext` 的组件（如 `ExplorerContent` 和状态栏视图按钮），只订阅 `FinderStoreContext` 的组件完全不受影响；同时“数据引擎生命周期”和“界面状态”各自独立，后续新增界面配置或业务回调时也更容易维护。

四周各个区域组件之间**不互相传递 props**，而是各自通过 Hook 从这两层 Context 读取数据或发起操作。

```mermaid
graph TD
    Provider[FinderProvider 统一入口] --> StoreCtx[FinderStoreContext 稳定的 store 引用]
    Provider --> ViewCtx[ExplorerViewContext 视图模式与回调]

    Adapter[外部传入的 adapter] -->|useMemo 创建| Create[createFinderStore]
    Create --> StoreCtx
    Unmount[组件卸载或切换 adapter] -.->|微任务安全释放| StoreCtx

    StoreCtx -->|useSyncExternalStore 按需订阅| SubNav[NavigationBar 与 SidebarNav]
    StoreCtx -->|useSyncExternalStore 按需订阅| SubMain[ExplorerContent 与 DetailsView]
    StoreCtx -->|useSyncExternalStore 按需订阅| SubStatus[StatusBar]

    ViewMode[viewMode 受控或非受控] --> ViewCtx
    OpenFile[onOpenFile 通过 ref 保持引用稳定] --> ViewCtx
    ViewCtx -->|useFinderViewMode 与 useFinderOpenFile| SubMain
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

- 所有 Tailwind v4 工具类都带有 `we:` 前缀，且关闭了全局样式重置，只会在最外层 `.we-root` 容器内生效。
- `theme`（浅色/深色）、`material`（Mica 渐变/纯色）和 `density`（常规/紧凑）直接以 `data-*` 属性写在根 `<div>` 上，通过 CSS 变量向内生效。切换主题或紧凑模式时，不需要通过 React Context 向下传递，也没有额外的渲染开销。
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
| [index.tsx](../packages/file-explorer/src/index.tsx) | 组件包入口 | 导出 `<FileExplorer />` 和常用 Hooks；渲染外层样式隔离容器，挂载主题、材质与密度属性 | M5：补充面向业务集成的扩展 props |
| [FinderProvider.tsx](../packages/file-explorer/src/context/FinderProvider.tsx) | 上下文统一入口 | 组合 `FinderStoreProvider` 和 `ExplorerViewProvider`，对外提供单一 `<FinderProvider />` | M5：配合新增配置扩展参数 |
| [FinderStoreContext.tsx](../packages/file-explorer/src/context/FinderStoreContext.tsx) | 核心数据上下文 | 为每个实例创建独立的 store、严格模式下安全释放资源，提供 `useFinderStoreApi` 和 `useFinderStore` | 保持只放稳定的 store 引用，不混入界面状态 |
| [ExplorerViewContext.tsx](../packages/file-explorer/src/context/ExplorerViewContext.tsx) | 界面状态与回调上下文 | 管理受控/非受控的 `viewMode`、稳定化外部回调，提供 `useFinderViewMode` 和 `useFinderOpenFile` | M5：按需扩展视图配置或拆分更多业务回调 |
| [context/index.ts](../packages/file-explorer/src/context/index.ts) | 上下文目录出口 | 统一导出 Provider、类型定义和全部 Context Hooks，供内部组件和包入口引用 | 随新增 Context 同步补充 |
| [ExplorerLayout.tsx](../packages/file-explorer/src/components/ExplorerLayout.tsx) | 页面四分区布局 | 组合顶部栏、左侧栏、主内容区（支持 `children` 替换）和底部状态栏 | M4：完善窄屏下的自适应布局 |
| [NavigationBar.tsx](../packages/file-explorer/src/components/navigation/NavigationBar.tsx) | 顶部导航与地址栏 | 订阅当前路径和面包屑数据，动态更新搜索框提示文案 | M1：接通前进/后退/上一级按钮和面包屑点击；M4：支持地址栏输入和搜索 |
| [CommandBar.tsx](../packages/file-explorer/src/components/command-bar/CommandBar.tsx) | 顶部命令栏 | 渲染 Win11 风格的按钮分组、尺寸和分隔线 | M3：接入新建、剪切/复制/粘贴、重命名、删除、排序和查看菜单 |
| [SidebarNav.tsx](../packages/file-explorer/src/components/sidebar/SidebarNav.tsx) | 左侧导航栏 | 展示快速访问列表，并根据当前路径高亮对应项 | M1/M4：支持点击跳转、多级目录树展开和懒加载 |
| [ExplorerContent.tsx](../packages/file-explorer/src/components/content/ExplorerContent.tsx) | 主内容区分发组件 | 处理加载中、出错和空文件夹状态，按当前 `viewMode` 渲染具体视图 | M1：接入大图标视图 `LargeIconsView`（目前暂显示 `DetailsView`）、补充出错重试和双击回调 |
| [DetailsView.tsx](../packages/file-explorer/src/components/content/DetailsView.tsx) | 详细信息表格视图 | 使用 TanStack Table v9 渲染四列表格，支持点击表头排序与 `aria-sort` 无障碍属性，预留虚拟滚动结构 | M1：双击打开；M2：选中、框选与键盘导航；M6：列宽拖拽和虚拟滚动 |
| [formatters.ts](../packages/file-explorer/src/components/content/formatters.ts) | 文本格式化工具 | 提供 Win11 中文风格的类型名称、24 小时制修改日期和文件大小格式化函数（含单元测试） | 按需补充更多文件扩展名映射 |
| [StatusBar.tsx](../packages/file-explorer/src/components/status-bar/StatusBar.tsx) | 底部状态栏 | 实时显示当前目录的项目总数、加载状态和已选数量 | M1：右下角视图切换按钮接入 `useFinderViewMode()` |
| [explorer.css](../packages/file-explorer/src/styles/explorer.css) | 布局尺寸与样式变量 | 定义基于 Win11 实测的尺寸变量、紧凑模式覆盖样式和搜索框 `100cqi` 宽度规则 | 随新视图和浮层组件持续补充 |
