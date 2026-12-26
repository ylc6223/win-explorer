# `@win-explorer/file-explorer` 组件结构与数据流

本文介绍 `@win-explorer/file-explorer` 的整体分层、状态与操作如何流转、样式怎样与外部页面隔离，以及当前源码目录的职责划分，帮助你在接入或二次开发时快速找到对应模块。

---

## 整体分层与模块结构

在整个仓库中，`@win-explorer/file-explorer` 属于最上层的业务组件包。它把两个底层包组合在一起，对外提供开箱即用的 `<FileExplorer />` 组件：

- **`@win-explorer/core`**：纯 TypeScript 编写的文件管理引擎，不依赖 React 或浏览器 DOM，负责管理目录缓存、导航历史、排序、选区、内部剪贴板与标准操作权限。
- **`@win-explorer/ui`**：通用的 Windows 11 风格桌面级 UI Kit（按钮、输入框、面包屑、右键菜单、弹窗、轻提示与 26 个本地矢量文件图标），不涉及具体的文件管理器业务。file-explorer 只使用主入口的 Win11 封装组件；shadcn 基础组件放在子路径 `@win-explorer/ui/shadcn`，业务层不直接引入（见 [ui 的 README](../packages/ui/README.md)）。

`<FileExplorer />` 自身不内置演示数据，也不使用全局共享的状态。所有文件数据都由外部应用通过 `adapter` 传入，同一个页面里可以同时放置多个互不干扰的实例。

![@win-explorer/file-explorer 分层架构图](./assets/file-explorer-architecture.svg)

---

## 页面布局骨架与区域标注

上面的分层图说明了代码如何组织，下面的骨架图则把实际渲染出来的界面区域、实测尺寸与对应组件一一对应起来：

- 整个组件由外层 `.we-root.we-explorer` 与 `ExplorerLayout` 包裹，内部按纵向分为顶部栏（`NavigationBar` + `CommandBar`）、中部工作区（`SidebarNav` + `<main>` 主内容区）和底部 `StatusBar`。
- 如果业务方传入自定义 `children`，组件只替换中间 `<main>` 区域，外围导航、命令栏、状态栏、确认弹窗和状态上下文全部保留。
- 轻提示（`WinToastViewport`）挂载在 `.we-root` 容器内部右下角；而右键菜单、下拉菜单与删除/冲突确认弹窗默认通过 `WinPortalProvider` 挂载到 `document.body`，既不会被容器 `overflow: hidden` 裁切，又能继承当前实例的主题。

![@win-explorer/file-explorer 页面布局骨架与组件标注图](./assets/file-explorer-layout.svg)

---

## 状态管理与数据流向

为了让多个实例互不干扰、同时避免局部交互引起整棵组件树不必要的重新渲染，`<FileExplorer />` 内部将不同职责和变化频率的上下文拆成多层组合：

```tsx
<WinPortalProvider theme={theme}>                 // 为 body 下的 Portal 浮层同步主题
  <FinderProvider ...>                            // 组合核心 Store、视图模式与外部事件
    <FinderStoreProvider ...>                     // 负责实例独立的 core store 与生命周期
      <ExplorerViewProvider ...>                  // 负责视图模式（details / large-icons）
        <ExplorerEventsProvider ...>              // 负责外部回调（onOpenFile / onSelectionChange）
          <ExplorerOperationsProvider>            // 命令表、改名流程与两个确认弹窗
            <ExplorerLayout>{children}</ExplorerLayout>
          </ExplorerOperationsProvider>
        </ExplorerEventsProvider>
      </ExplorerViewProvider>
    </FinderStoreProvider>
  </FinderProvider>
</WinPortalProvider>
```

> 说明：包入口 `src/index.tsx` 对外只暴露 `<FileExplorer />` 与相关类型，不公开内部 `FinderProvider` 和 Context Hooks；外部应用通过 Props（以及后续 M5 的 `ref` 方法）与组件交互。

![@win-explorer/file-explorer 状态订阅与操作数据流拓扑图](./assets/file-explorer-dataflow.svg)

各层上下文的职责划分如下：

1. **`FinderStoreProvider`（核心数据层，`FinderStoreContext`）**  
   管理文件系统相关的核心状态，例如当前路径、目录缓存、加载状态、排序规则、选中项与剪贴板。每个实例在首次挂载时调用 `createFinderStore`（配置 `autoLoad: false`、`autoWatch: false`、`disposeAdapter: false`）纯构造一份独立的 Zustand store，避免在渲染阶段触发副作用；真正挂载后由 `useEffect` 对称调用 `store.start()` 与 `store.destroy()`，兼容 React 严格模式，也不会在卸载时替宿主销毁外部传入的 `adapter`。
   - `adapter` 与 `initialPath` 仅在首次挂载时生效；如需切换数据源或重置实例，变更组件 `key` 即可。
   - 子组件通过 `useFinderStore(selector)`（底层使用 React 原生 `useSyncExternalStore`）只订阅自己需要的数据。
   - 在事件回调或副作用里需要读取最新状态或执行写操作时，通过 `useFinderStoreApi()` 直接拿到稳定的 store 引用。

2. **`ExplorerViewProvider`（视图展示态层，`ExplorerViewContext`）**  
   专门管理视图模式 `viewMode`（支持受控与非受控），在切换到相同值时跳过多余回调。排序规则参与核心列表计算，因此留在 `@win-explorer/core`；视图模式属于纯界面展示切换，由这一层单独维护。

3. **`ExplorerEventsProvider`（外部事件层，`ExplorerEventsContext`）**  
   承接宿主传入的外部事件回调（目前包括 `onOpenFile` 与 `onSelectionChange`）。Context 里只放引用永不变化的调度对象，内部通过 `ref` 读取最新回调，并直接订阅 `storeApi` 的选区变化来通知 `onSelectionChange`，避免宿主传内联函数引发子树重新渲染。

4. **`ExplorerOperationsProvider`（命令表层，`ExplorerOperationsContext`）**  
   命令栏、右键菜单和快捷键共用一张命令表（`commands/useCommandTable.ts`）。每条命令有 `isEnabled` 和 `run` 两个方法：能不能执行一律用 core 的 `finderActions` 判断；大多数命令的 `run` 也直接用 core 的，只有删除（先确认）、粘贴（先处理同名）、复制地址（写系统剪贴板）改写了 `run`。三个入口只负责“按钮 / 按键 → 命令名”，组件里通过 `useExplorerCommand(name, ctx)` 拿到 `{ enabled, run }`。
   这一层分成两个 Context：`useExplorerCommands()` 提供命令表、`FinderConfig` 和改名流程，引用固定不变；`useExplorerDialogs()` 提供删除确认和同名冲突两个弹窗的状态，弹窗开关时只有布局层和键盘 Hook 重新渲染。`FinderConfig`（目前是 `selectionMode` 和打开普通文件的回调）由 `<FileExplorer />` 的 Props 整理后传进来。

5. **`ExplorerActiveContext`（焦点与激活态层，`useExplorerActive`）**  
   挂载在 `ExplorerLayout` 内部，追踪当前实例是否处于激活状态以及是否通过键盘触发焦点，用于区分窗口失焦时的选中样式，并保证快捷键只在组件获得焦点时生效，不抢占宿主页面的快捷键。

### 为什么要按变化频率拆成多层 Provider？

这取决于 React Context 的更新机制：**只要某个 Context 的 `value` 发生变化，所有读取这个 Context 的组件都会跟着重新渲染，即使它们根本没用到发生变化的字段。**

- 如果把 `store`、`viewMode`、操作弹窗状态和外部回调塞进同一个 Context，切换视图或弹出提示条都会让导航栏、侧边栏等无关区域被迫重新渲染。
- 拆开之后，切换 `viewMode` 只会影响读取了 `ExplorerViewContext` 的组件（如 `ExplorerContent` 和 `StatusBar`）；弹出删除确认框只影响依赖弹窗状态的布局层，不会牵连无关区域。

### 新的状态或配置应该放进哪一层？

后续扩展功能时，可以按下面五条原则判断归属位置：

| 状态类型 | 归属位置 | 典型例子 | 原因 |
| :--- | :--- | :--- | :--- |
| 文件管理核心数据与操作 | `@win-explorer/core`（`FinderStoreContext`） | 当前路径、目录缓存、加载状态、排序规则、选中项、剪贴板、导航历史 | 不依赖 React 也能独立描述，不同视图需要共享同一份数据 |
| 命令与弹窗状态 | `ExplorerOperationsContext` | 命令表、删除确认弹窗、粘贴同名冲突请求 | 三个入口共用同一张命令表，M5 定制菜单时只需往表里加命令或替换 `run` |
| React 界面展示态 | `ExplorerViewContext` | 视图模式 `viewMode` | 属于纯界面展示切换，需要支持受控与非受控 |
| 宿主交互事件回调 | `ExplorerEventsContext` | `onOpenFile`、`onSelectionChange` 及后续扩展回调 | 引用需要保持永久稳定，不能被界面状态变化连带重渲染 |
| 纯视觉主题与尺寸外观 | 根容器 `data-*` 属性 + `WinPortalProvider` | `theme`、`material`、`density` | 直接通过 CSS 变量生效，切换时不触发业务子树重渲染 |

### `useFinderStore` 与 `useFinderStoreApi` 怎么选？

这两个 Hook 都来自 `FinderStoreContext`，区别在于**会不会触发组件重新渲染**：

- **`useFinderStore(selector)`：订阅数据，用于渲染界面**  
  只要 `selector` 返回的值变了，组件就会重新渲染。凡是要把数据显示在页面上的场景（面包屑、文件列表、选中数量），都用它。
- **`useFinderStoreApi()`：获取 store 对象本身，不会触发重新渲染**  
  它返回的是持续存活的 `store` 对象（引用始终不变），提供 `getState()`、`subscribe()` 等方法。适合在点击事件里按需读取最新状态并调用方法（如点击列头排序、点击刷新），或在 `useEffect` 里手动订阅变化（如切换目录后把滚动条回到顶部）。

> 简单记法：要把数据画到页面上，用 `useFinderStore`；只在事件回调或副作用里临时取最新值、调方法或手动监听，用 `useFinderStoreApi`。

---

## 典型交互是如何运转的

### 示例一：点击列头排序

以“详细信息”视图中点击列头排序为例，可以看到一次标准的单向数据流：

1. 用户点击 `DetailsView` 的列头（例如“修改日期”）。
2. `DetailsView` 计算出下一次的排序方向，通过 `useFinderStoreApi()` 调用 `storeApi.getState().setSort(...)`。
3. Store 更新后，只通知订阅了相关数据的组件：`ExplorerContent` 重新获取排序后的列表传给 `DetailsView`，`DetailsView` 同步更新表头排序箭头；导航栏、侧边栏和状态栏不会重新渲染。

> 提示：`DetailsView` 开启了 `manualSorting: true`。TanStack Table 只负责管理列定义和表格渲染，真正的排序逻辑统一放在 `@win-explorer/core` 中，因此切到大图标视图时也能直接复用同一套排序结果。

```mermaid
sequenceDiagram
    participant U as 用户
    participant D as DetailsView
    participant S as FinderStore
    participant C as ExplorerContent

    U->>D: 点击列头（如修改日期）
    D->>D: 计算下一排序方向
    D->>S: 调用 storeApi.setSort
    S-->>C: 通知订阅者状态已更新
    C->>C: 重新获取排序后的文件列表
    C->>D: 传入新的 items 重新渲染
```

### 示例二：删除文件与确认弹窗

以右键菜单、命令栏或 `Delete` 键触发删除为例，可以看到操作编排层如何把业务弹窗与底层引擎解耦：

1. 用户点击删除按钮或按下 `Delete` 键，入口统一执行命令表里的 `delete` 命令。
2. 命令先用 core 的 `finderActions.delete.isEnabled` 校验适配器能力与权限，然后把待删条目写入 `deleteDialogItems` 并等待用户选择。
3. `ExplorerLayout` 渲染的 `DeleteConfirmDialog`（底层使用 `@win-explorer/ui` 的 `WinDialog`）通过 Portal 弹出确认框；此时 `hasOpenDialog` 为 `true`，键盘 Hook 会暂停列表快捷键。
4. 用户点击“删除”后，弹窗关闭并将焦点还给文件列表；`delete` 命令继续调用 `storeApi.getState().deleteItems(...)` 执行删除，最后根据结果通过 `WinToastViewport` 弹出轻提示。

```mermaid
sequenceDiagram
    participant U as 用户
    participant Op as ExplorerOperations
    participant Dlg as DeleteConfirmDialog
    participant S as FinderStore

    U->>Op: 触发删除（命令栏 / 右键 / Delete 键）
    Op->>Op: 校验权限并准备待删条目
    Op->>Dlg: 写入 deleteDialogItems 打开确认框
    U->>Dlg: 点击确认删除
    Dlg->>Op: confirmDeleteDialog()
    Op->>S: 调用 storeApi.deleteItems()
    S-->>Op: 返回成功与失败统计
    Op->>U: 通过 WinToastViewport 显示删除结果
```

---

## 样式隔离与浮层主题继承

为了防止组件样式和外部项目的 CSS 互相影响，`@win-explorer/file-explorer` 采用了以下隔离机制：

- **前缀与作用域隔离**：所有 Tailwind v4 工具类都带 `we:` 前缀，关闭了全局样式重置；`.we-root` 的主题变量与基础样式放在 `@layer base` 内，既只作用于组件自身，也能被 `@layer utilities` 中的 `we:bg-*` 等工具类正常覆盖。业务方只需引入 `@win-explorer/file-explorer/styles.css`，产物顶部会自动引入 `@win-explorer/ui/styles.css`。`styles.css` 只包含 Win11 封装层和它组合的 8 个 shadcn 基础组件的样式（约 56 KB），其余 shadcn 组件的样式在 `@win-explorer/ui/shadcn.css`，宿主直接使用 `@win-explorer/ui/shadcn` 时才需要另外引入。
- **纯 CSS 外观属性**：`theme`（浅色/深色）、`material`（Mica 渐变/纯色）和 `density`（常规/紧凑）直接以 `data-*` 属性写在根 `<div>` 上，通过 CSS 变量向内生效（其中 `dark` 变体只响应 `data-theme="win11-dark"`，不受宿主页面 `.dark` 类影响）。
- **Portal 浮层主题同步**：右键菜单、下拉菜单与确认弹窗默认通过 Portal 挂载到 `document.body`，避免被外层 `overflow: hidden` 裁切；`WinPortalProvider` 会把当前实例的 `theme` 传递给浮层节点，并在浮层上挂载 `we-root` 与 `data-theme`，保证浮层脱离原 DOM 树后仍然继承正确的浅/深色主题。
- **容器查询适配**：搜索框等局部区域使用 CSS 容器查询（`100cqi`），会根据文件管理器自身宽度自动缩放，而不依赖整个浏览器窗口宽度。

---

## 源码目录说明

| 文件 | 作用 | 目前已实现 | 后续计划 |
| :--- | :--- | :--- | :--- |
| [index.tsx](../packages/file-explorer/src/index.tsx) | 组件包入口 | 对外导出 `<FileExplorer />` 与相关类型；渲染 `.we-root` 隔离容器与 `WinPortalProvider`，挂载主题、材质与密度属性 | M5：补充面向业务集成的扩展 props 与 `ref` 方法 |
| [FinderProvider.tsx](../packages/file-explorer/src/context/FinderProvider.tsx) | 上下文统一入口 | 组合 `FinderStoreProvider`、`ExplorerViewProvider` 与 `ExplorerEventsProvider` | M5：配合业务配置扩展参数 |
| [FinderStoreContext.tsx](../packages/file-explorer/src/context/FinderStoreContext.tsx) | 核心数据上下文 | 为每个实例创建独立的 store、严格模式下安全释放资源，提供 `useFinderStoreApi` 和 `useFinderStore` | 保持只放稳定的 store 引用，不混入界面状态 |
| [ExplorerViewContext.tsx](../packages/file-explorer/src/context/ExplorerViewContext.tsx) | 视图模式上下文 | 管理受控/非受控的 `viewMode`，提供 `useFinderViewMode` | M5：按需扩展视图配置 |
| [ExplorerEventsContext.tsx](../packages/file-explorer/src/context/ExplorerEventsContext.tsx) | 外部事件上下文 | 承接 `onOpenFile` 与 `onSelectionChange` 回调并保持引用稳定 | M5：补充 `onNavigate` 等业务事件 |
| [ExplorerOperationsContext.tsx](../packages/file-explorer/src/context/ExplorerOperationsContext.tsx) | 命令与弹窗上下文 | 提供命令表、`FinderConfig`、改名提交（`useExplorerCommands`），删除确认和同名冲突弹窗状态（`useExplorerDialogs`），以及订阅单条命令的 `useExplorerCommand(name, ctx)` | M5：支持业务方接管确认弹窗或扩展自定义命令 |
| [commands/](../packages/file-explorer/src/commands/) | 命令表 | `types.ts` 定义命令名和 `{ isEnabled, run }`；`useCommandTable.ts` 组装命令表，可用性全部来自 core 的 `finderActions`，删除、粘贴、复制地址改写 `run`；粘贴的同名检测用 core 的 `previewTransferConflicts` | M5：开放给业务方增加、隐藏、替换命令 |
| [utils/dom.ts](../packages/file-explorer/src/utils/dom.ts) | DOM 小工具 | `isEditableTarget` 判断事件是否来自输入框或可编辑区域，键盘 Hook 和右键菜单共用 | 按需补充 |
| [ExplorerToastContext.tsx](../packages/file-explorer/src/context/ExplorerToastContext.tsx) | 轻提示上下文 | 维护容器内提示队列。弹提示的 `notify` 和提示列表分成两个 Context，弹出或关闭提示时只有提示视口重新渲染 | M5：随多语言包调整文案 |
| [errors/](../packages/file-explorer/src/errors/) | 错误出口 | `messages.ts` 是“错误码 + 操作 → 中文文案”映射表；`ExplorerErrorContext.tsx` 提供唯一出口 `reportError`，先交给宿主 `onError`，没被拦下时再弹提示；`ExplorerErrorBoundary.tsx` 在渲染出错时只替换组件区域 | M5：映射表并入多语言语言包 |
| [context/index.ts](../packages/file-explorer/src/context/index.ts) | 上下文目录出口 | 统一导出包内使用的 Provider、类型定义和 Context Hooks | 随新增 Context 同步补充 |
| [ExplorerLayout.tsx](../packages/file-explorer/src/components/ExplorerLayout.tsx) | 页面四区域布局 | 组合顶部栏、左侧栏、主内容区（支持 `children` 替换）、底部状态栏，以及确认弹窗与 Toast 容器 | M4：完善窄屏自适应与侧栏宽度调整 |
| [NavigationBar.tsx](../packages/file-explorer/src/components/navigation/NavigationBar.tsx) | 顶部导航与地址栏 | 后退/前进/上一级/刷新按钮与禁用态、基于 `WinBreadcrumb` 的可点击面包屑与搜索框占位 | M4：支持地址栏输入、面包屑下拉菜单和搜索 |
| [CommandBar.tsx](../packages/file-explorer/src/components/command-bar/CommandBar.tsx) | 顶部命令栏 | 接入新建下拉、剪切/复制/粘贴、重命名、删除、排序下拉、查看下拉与权限禁用态 | M4：窄屏溢出收进“...”；M5：支持业务自定义项 |
| [SidebarNav.tsx](../packages/file-explorer/src/components/sidebar/SidebarNav.tsx) | 左侧导航栏 | 展示快速访问列表并根据当前路径高亮对应项 | M4：多级目录树与懒加载；M5：支持业务传入自定义入口 |
| [ExplorerContent.tsx](../packages/file-explorer/src/components/content/ExplorerContent.tsx) | 主内容区分发组件 | 处理加载中、出错重试和空文件夹状态，集成框选、键盘导航与右键菜单，按 `viewMode` 分发视图 | M6：拖拽移动与外部文件拖入上传 |
| [DetailsView.tsx](../packages/file-explorer/src/components/content/DetailsView.tsx) | 详细信息表格视图 | 使用 TanStack Table 渲染四列表格，支持表头排序、多选/框选、慢速二次单击改名与剪切半透明反馈 | M5：支持自定义列；M6：列宽拖拽与大目录虚拟滚动 |
| [LargeIconsView.tsx](../packages/file-explorer/src/components/content/LargeIconsView.tsx) | 大图标网格视图 | 渲染 `64px` 图标与自动换行文件名，共享排序与选区，支持框选、键盘导航与原地改名 | M6：拖拽与大目录虚拟滚动 |
| [ExplorerContextMenu.tsx](../packages/file-explorer/src/components/content/ExplorerContextMenu.tsx) | 右键菜单 | 区分条目右键与空白处右键，提供 Win11 顶部快捷图标条、二级子菜单、快捷键提示与权限禁用态 | M5：支持业务增删或替换菜单项 |
| [InlineRenameInput.tsx](../packages/file-explorer/src/components/content/InlineRenameInput.tsx) | 原地重命名输入 | 默认选中文件名主干（不含扩展名），支持 Enter 确认、Esc 取消与非法命名/重名提示 | 保持聚焦与校验逻辑独立 |
| [MarqueeOverlay.tsx](../packages/file-explorer/src/components/content/MarqueeOverlay.tsx) | 拖拽框选矩形 | 渲染空白处拖拽时的半透明选区矩形 | 与 `useMarqueeSelection` 配合维护 |
| [selectionHelpers.ts](../packages/file-explorer/src/components/content/selectionHelpers.ts) | 选区辅助工具 | 统一处理单击、`Ctrl/Cmd` 加选与 `Shift` 区间连选的计算逻辑 | 按需补充边界用例 |
| [formatters.ts](../packages/file-explorer/src/components/content/formatters.ts) | 文本格式化工具 | 提供 Win11 中文风格的 24 小时制修改日期和文件大小格式化函数；大小换算统一调用 core 的 `formatFileSize`（状态栏用 `decimals: "auto"` 保留 3 位有效数字） | M5：随多语言包抽离文案 |
| [DeleteConfirmDialog.tsx](../packages/file-explorer/src/components/dialogs/DeleteConfirmDialog.tsx) | 删除确认弹窗 | 基于 `WinDialog` 渲染单选/多选删除确认提示 | M5：支持多语言与业务接管 |
| [ConflictResolutionDialog.tsx](../packages/file-explorer/src/components/dialogs/ConflictResolutionDialog.tsx) | 粘贴同名冲突弹窗 | 跨目录粘贴重名时提供替换、跳过、保留两者三种处理方式 | M5：支持多语言与业务接管 |
| [StatusBar.tsx](../packages/file-explorer/src/components/status-bar/StatusBar.tsx) | 底部状态栏 | 显示项目总数、已选数量与合计大小、加载状态，以及右下角视图快捷切换按钮 | M5：支持多语言 |
| [useExplorerActive.ts](../packages/file-explorer/src/hooks/useExplorerActive.ts) | 激活态与焦点 Hook | 追踪组件激活状态与键盘焦点可见性，供多态选中样式与快捷键作用域判断使用 | 保持与布局层事件捕获同步 |
| [useExplorerKeyboard.ts](../packages/file-explorer/src/hooks/useExplorerKeyboard.ts) | 键盘导航与快捷键 Hook | 方向键、Home/End、空格在这里处理；其余快捷键（Enter、Backspace、`Alt+←/→/↑`、`F2`、`Delete`、`Ctrl+A/C/X/V`、`Ctrl+Shift+N`、`Esc`）只做“按键 → 命令名”，交给命令表执行，按键表来自 `FinderConfig.shortcuts` | M5：开放快捷键覆盖 |
| [useMarqueeSelection.ts](../packages/file-explorer/src/hooks/useMarqueeSelection.ts) | 拖拽框选 Hook | 处理空白处拖拽框选、相交命中计算与边缘自动滚动 | M6：配合虚拟滚动容器适配 |
| [useSlowRenameClick.ts](../packages/file-explorer/src/hooks/useSlowRenameClick.ts) | 慢速二次单击 Hook | 区分双击打开与慢速二次单击进入原地重命名 | 保持与浏览器双击阈值兼容 |
| [explorer.css](../packages/file-explorer/src/styles/explorer.css) | 布局尺寸与样式变量 | 定义基于 Win11 实测的尺寸变量、浅深色底色、紧凑模式样式和搜索框 `100cqi` 宽度规则 | 随新视图和浮层组件持续补充 |
