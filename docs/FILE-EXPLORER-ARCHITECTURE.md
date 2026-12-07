# `@win-explorer/file-explorer` 组件架构全景图

> 本文档梳理 `@win-explorer/file-explorer` 的包依赖边界、组件树、实例状态流、排序闭环及样式隔离体系。所有 Mermaid 图均采用最基础的纯文本兼容语法与紧凑纵向布局，适配 VS Code、GitHub 与飞书文档/画板导入。

---

## 一、系统分层与包依赖全景

`@win-explorer/file-explorer` 位于 Monorepo 的**第 3 层（业务应用层）**，单向组合纯 TS 状态引擎（`@win-explorer/core`）与桌面级通用 UI Kit（`@win-explorer/ui`），不内置假数据、不使用全局单例。

```mermaid
graph TD
    Host[宿主应用] -->|传入 adapter 与主题| FE[FileExplorer 根壳层]
    FE --> Provider[FinderProvider 实例状态层]
    Provider --> Layout[ExplorerLayout 四分区壳层]

    Layout --> Chrome[四周壳层 导航 命令 侧栏 状态]
    Layout --> Content[主视图 ExplorerContent 与 DetailsView]

    Provider -->|createFinderStore| Core[core 状态引擎]
    Chrome -->|WinButton 与 WinInput| UI[ui Win11 控件库]
    Content -->|FileIcon| UI
    Content -->|useTable| Table[tanstack react-table v9]
```

---

## 二、组件树与四分区布局

`<FileExplorer />` 采用贴合 Windows 11 实测尺寸的四分区布局，并支持宿主通过 `children` 插槽替换主内容区（保留外框与 `FinderProvider` 状态上下文）。

```mermaid
graph TD
    Root[FileExplorer 隔离容器] --> Provider[FinderProvider]
    Provider --> Layout[ExplorerLayout]

    Layout --> Header[header 顶部栏]
    Layout --> Body[中部工作区]
    Layout --> Status[footer 状态栏 StatusBar]

    Header --> Nav[NavigationBar 49px]
    Header --> Cmd[CommandBar 46px]

    Body --> Side[SidebarNav 154px]
    Body --> Main[main 主内容区]

    Main -->|默认| Content[ExplorerContent]
    Main -->|自定义插槽| Slot[children]

    Content --> States[加载 报错 空目录]
    Content --> Details[DetailsView 表格视图]
    Details --> Format[formatters 日期 大小 类型]
```

---

## 三、实例状态所有权与数据流

组件将状态切分为两层：**领域状态**（目录缓存、当前路径、排序、选中）由每个实例独立的 Vanilla Zustand Store 托管，通过 `useSyncExternalStore` 细粒度订阅；**React 展示态与回调**（受控/非受控 `viewMode`、`onOpenFile`）由 `FinderProvider` Context 透传。

```mermaid
graph TD
    Adapter[宿主 adapter] -->|useMemo| Create[createFinderStore]
    Create --> Store[FinderStoreApi 单实例]
    Unmount[卸载或切换] -.->|queueMicrotask 释放| Store

    Store -->|useSyncExternalStore| SubNav[NavigationBar 与 SidebarNav]
    Store -->|useSyncExternalStore| SubMain[ExplorerContent 与 DetailsView]
    Store -->|useSyncExternalStore| SubStatus[StatusBar]

    ViewMode[viewMode 受控或非受控] -->|Context| SubMain
    OpenFile[onOpenFile 回调] -->|Context| SubMain
```

---

## 四、核心交互闭环：`DetailsView` 表头排序

`DetailsView` 启用 `manualSorting: true`，仅由 TanStack Table v9 负责表格建模与列渲染，真实排序计算统一交回 `@win-explorer/core`，确保未来接入其他视图时排序规则一致。

```mermaid
sequenceDiagram
    participant U as 用户
    participant D as DetailsView
    participant S as FinderStore
    participant C as ExplorerContent

    U->>D: 点击列头 如修改日期
    D->>D: 计算下一排序方向
    D->>S: storeApi.setSort
    S-->>C: 通知订阅更新
    C->>C: createVisibleItemsSelector 排序
    C->>D: 传入新 items 重渲染
```

---

## 五、样式隔离与主题令牌体系

最外层 `.we-root.we-explorer` 配合 Tailwind v4 的 `we:` 前缀与无全局 Preflight 隔离宿主样式，并通过容器查询 `100cqi` 驱动搜索框响应式缩放。

```mermaid
graph TD
    Host[宿主页面 CSS] -.->|we 前缀隔离零污染| Root[div.we-root.we-explorer]

    Root --> Theme[data-theme light 或 dark]
    Root --> Mat[data-material mica 或 solid]
    Root --> Den[data-density normal 或 compact]

    Theme --> UIStyle[ui 主题色与圆角]
    Mat --> UIStyle
    Den --> ExpStyle[explorer.css 实测几何与 100cqi]
    Theme --> ExpStyle
```

---

## 六、源码模块索引与实现现状

| 文件 | 职责说明 | 当前已落地能力 | 待后续里程碑接入 |
| :--- | :--- | :--- | :--- |
| [index.tsx](../packages/file-explorer/src/index.tsx) | 包入口与根壳层 | 导出 `<FileExplorer />` 及 Hooks；挂载隔离容器与主题/材质/密度属性 | M5：补全业务嵌入扩展 Props |
| [FinderContext.tsx](../packages/file-explorer/src/context/FinderContext.tsx) | 实例状态隔离层 | `createFinderStore` 隔离、StrictMode 安全释放、`useSyncExternalStore`、`viewMode` 双模式 | 随交互扩展补充辅助 Hook |
| [ExplorerLayout.tsx](../packages/file-explorer/src/components/ExplorerLayout.tsx) | 四分区骨架 | 顶部栏、左侧栏、主区（含 `children` 插槽）、底部状态栏完整布局 | M4：窄屏适配与容器响应细化 |
| [NavigationBar.tsx](../packages/file-explorer/src/components/navigation/NavigationBar.tsx) | 顶部导航与地址栏 | 订阅 `currentPath` 与 `selectBreadcrumbs`、搜索框占位动态更新 | M1：导航按钮与面包屑点击；M4：地址栏编辑与搜索 |
| [CommandBar.tsx](../packages/file-explorer/src/components/command-bar/CommandBar.tsx) | 顶部操作命令栏 | Win11 按钮分组、尺寸与分割线视觉壳层 | M3：新建/剪贴板/重命名/删除/排序/查看菜单与动作 |
| [SidebarNav.tsx](../packages/file-explorer/src/components/sidebar/SidebarNav.tsx) | 左侧导航窗格 | 静态快速访问列表、按 `currentPath` 高亮当前项 | M1/M4：点击跳转、多级目录树展开与懒加载 |
| [ExplorerContent.tsx](../packages/file-explorer/src/components/content/ExplorerContent.tsx) | 主内容视图分发 | 加载中 / 报错 / 空目录三态展示、订阅排序过滤后的目录条目 | M1：接入 `LargeIconsView`（当前 `large-icons` 暂回退到 `DetailsView`）、错误重试、传入 `onActivateItem` |
| [DetailsView.tsx](../packages/file-explorer/src/components/content/DetailsView.tsx) | 详细信息表格视图 | TanStack Table v9 四列展示、点击表头驱动 Core 排序、`aria-sort` 无障碍、虚拟滚动结构预留 | M1：双击打开；M2：选中/框选/键盘导航；M6：列宽拖拽与虚拟滚动 |
| [formatters.ts](../packages/file-explorer/src/components/content/formatters.ts) | 字段格式化纯函数 | Win11 中文风格类型映射、24h 修改日期、文件大小换算（含单测） | 按需补充扩展名映射 |
| [StatusBar.tsx](../packages/file-explorer/src/components/status-bar/StatusBar.tsx) | 底部状态栏 | 实时显示项目总数、加载状态、已选数量 | M1：右下角视图按钮绑定 `useFinderViewMode()` |
| [explorer.css](../packages/file-explorer/src/styles/explorer.css) | 专属几何布局令牌 | 全部 Win11 26H2 实测像素变量、`compact` 密度覆写、`100cqi` 搜索框宽度 | 随新视图/浮层持续补充 |
