# `<FileExplorer />` 对外 API 草案（M1-7）

> **状态**：草案定稿（M1 起按本约定实现，M2 ~ M5 逐步补全）  
> **目标**：提前约定 `<FileExplorer />` 的 Props、受控/非受控模式、事件回调、Ref 命令句柄与业务扩展点命名，确保 M1 ~ M4 内部实现不写死结构、M5 接入时不返工。

---

## 一、核心类型约定

`@win-explorer/core` 提供默认快捷键和按键匹配函数。`<FileExplorer />` 负责识别输入框和可编辑区域，让这些区域保留原生键盘行为。

```ts
import type {
  FileItem,
  FileSystemAdapter,
  FinderError,
  SortDescriptor,
} from "@win-explorer/core";
import type { MaterialPreset, ThemePreset } from "@win-explorer/ui";
import type { ReactNode } from "react";

/** 视图模式（与 Windows 11 资源管理器命名一致，后续按需扩展 medium-icons / list 等） */
export type ExplorerViewMode = "details" | "large-icons";

/** 布局密度 */
export type ExplorerDensity = "normal" | "compact";
```

---

## 二、`<FileExplorer />` Props 契约

| 分组 | Prop 名称 | 类型 | 默认值 | 实现阶段 | 说明 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **数据源** | `adapter` | `FileSystemAdapter` | **必填** | 已完成 | 文件系统适配器（由外部应用显式传入，无内置默认假数据；仅首次挂载生效，如需切换数据源或重置实例请修改组件 `key`；组件卸载时不会调用 `adapter.dispose()`，由宿主自行管理释放） |
| **主题外观** | `theme` | `ThemePreset` | `"win11-light"` | 已完成 | 主题预设（浅色 / 深色） |
| | `material` | `MaterialPreset` | `"mica"` | 已完成 | 顶栏与侧栏材质（`mica` / `solid`） |
| | `density` | `ExplorerDensity` | `"normal"` | 已完成 | 布局密度（`normal` / `compact`） |
| | `className` | `string` | `undefined` | 已完成 | 外层 `.we-root` 容器自定义类名 |
| **路径导航** | `initialPath` | `string` | `"/"` | 已完成 | 首次挂载时的初始打开路径（仅初始化生效；如需重置实例，通过 `key` 控制） |
| | `onNavigate` | `(path: string) => void` | `undefined` | M5 | 路径变更时通知外部（不提供受控 `path`，外部主动跳转使用 `ref.navigate()`） |
| **视图模式** | `defaultViewMode` | `ExplorerViewMode` | `"details"` | **M1** | 非受控模式初始视图 |
| | `viewMode` | `ExplorerViewMode` | `undefined` | **M1** | 受控当前视图模式 |
| | `onViewModeChange` | `(mode: ExplorerViewMode) => void` | `undefined` | **M1** | 视图切换时触发 |
| **选中状态** | `selectionMode` | `"none" \| "single" \| "multiple"` | `"multiple"` | **M4.2** | 选择模式（仅首次挂载生效）。`single` 时 Ctrl / Shift 加选、框选、全选都只保留一项；`none` 时不能选中条目，只移动键盘焦点 |
| | `onSelectionChange` | `(items: FileItem[]) => void` | `undefined` | **M2** | 选中集合变化时触发（不提供受控 `selectedPaths`，外部主动修改选中项使用 `ref.select()` / `ref.clearSelection()`） |
| **核心事件** | `onOpenFile` | `(item: FileItem) => void` | `undefined` | **M1** | 双击或回车打开普通文件时触发 |
| | `onError` | `(error: FinderError, info: ExplorerErrorInfo) => unknown` | `undefined` | **M4.2** | 读取目录、搜索、文件操作失败或组件内部渲染出错时通知外部。`info` 为 `{ operation, locationId, paths, message }`，`message` 是内置提示的中文文案；返回 `false` 时不弹出内置提示（目录加载失败和改名失败本来就显示在界面上，不弹提示） |
| **自定义内容** | `children` | `ReactNode` | `undefined` | 已完成 | 可选的自定义主内容区；未传入时渲染内置文件视图（不推荐常规业务覆盖） |

> **对外导出边界**：`@win-explorer/file-explorer` 默认只对外暴露 `<FileExplorer />` 组件、相关 Prop 类型与（M5 的）`ref` 句柄，不将内部 `FinderProvider` 或 Store Hooks 作为公开 API；需要纯状态引擎的自定义场景请直接使用 `@win-explorer/core`。

---

## 三、Ref 命令句柄规划（M5 实现）

通过 `ref`（React 19 直接作为 Prop，React 18 兼容 `forwardRef`）对外暴露实例级命令：

```ts
export interface FileExplorerHandle {
  /** 跳转到指定目录 */
  navigate(path: string, opts?: { replace?: boolean }): Promise<void>;
  /** 历史后退 / 前进 */
  goBack(): Promise<void>;
  goForward(): Promise<void>;
  /** 强制刷新当前目录 */
  refresh(): Promise<void>;
  /** 选中指定路径集合 / 清空选择 */
  select(paths: readonly string[]): void;
  clearSelection(): void;
  /** 获取当前路径与视图模式快照 */
  getCurrentPath(): string;
  getViewMode(): ExplorerViewMode;
  /** 将键盘焦点移入主文件区域 */
  focus(): void;
}
```

---

## 四、业务扩展点规划（M5 实现，M1 预留结构）

### 1. 详细信息视图自定义列（兼容 `@tanstack/react-table`）
为满足业务方在详细信息视图追加“作者 / 审批状态 / 标签”等基于 `FileItem.meta` 的列，并允许自定义排序方向与比较规则，约定列定义结构如下：

```ts
export interface ExplorerColumnDef {
  /** 唯一列标识（内置列保留 id：name / modifiedAt / kind / size） */
  id: string;
  /** 表头显示标题 */
  header: string;
  /** 默认列宽（px） */
  width?: number;
  /** 最小列宽（px） */
  minWidth?: number;
  /** 对齐方式 */
  align?: "left" | "right";
  /** 是否允许点击表头排序（默认 false） */
  sortable?: boolean;
  /** 首次点击该列时的默认排序方向（默认 "ascending"） */
  defaultSortDirection?: "ascending" | "descending";
  /** 自定义比较函数（未提供时仅按内置列逻辑处理） */
  compare?: (a: FileItem, b: FileItem) => number;
  /** 单元格渲染函数 */
  renderCell: (item: FileItem) => ReactNode;
}
```

- 内置 4 列默认排序方向遵循 Windows 11 习惯：
  - `name`（名称）、`kind`（类型）：首次点击默认 `"ascending"`（升序）
  - `modifiedAt`（修改日期）、`size`（大小）：首次点击默认 `"descending"`（降序）
- 后续 M5 可通过 `columns?: ExplorerColumnDef[]` 追加、隐藏或替换列。

### 2. 其他业务扩展口（M5 统一补全）
- **菜单与命令栏定制**：`contextMenuItems` / `commandBarItems`（支持按 id 隐藏、追加或替换）
- **左侧栏入口**：`sidebarItems`（由业务方传入自定义快捷入口，取代静态占位）
- **弹出层容器**：`portalContainer?: HTMLElement | null`（默认挂载在 `.we-root` 内部以保持主题隔离）
- **多语言**：`locale?: string`、`messages?: Partial<ExplorerMessages>`（默认简体中文）

---

## 五、`@win-explorer/ui` 导出范围（M4.2 第五批）

| 入口 | 导出内容 | 样式 |
| :--- | :--- | :--- |
| `@win-explorer/ui` | Win11 封装组件、`FileIcon` 与图标工具、Hooks、`cn`、`ThemePreset` / `MaterialPreset` | `@win-explorer/ui/styles.css` |
| `@win-explorer/ui/shadcn` | shadcn/ui v4 全部基础组件 | `@win-explorer/ui/shadcn.css`（需与 `styles.css` 一起引入） |
| `@win-explorer/ui/tokens-theme.css` | Tailwind v4 语义映射与 `dark` 变体声明，供上层包编译自己的样式时复用 | — |

- 这是一次破坏性变更：原先从主入口引入的 `Switch`、`Table` 等 shadcn 组件要改为从 `@win-explorer/ui/shadcn` 引入，并补上 `shadcn.css`。
- 主入口是稳定的公共 API；子路径跟随 shadcn CLI 升级，Props 可能随上游变化。
- `@win-explorer/file-explorer` 只依赖主入口，`<FileExplorer />` 的使用方写法不变。
