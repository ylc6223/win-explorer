# `<FileExplorer />` 对外 API 草案（M1-7）

> **状态**：草案定稿（M1 起按本契约落位，M2 ~ M5 渐进补全实现）  
> **目标**：提前约定 `<FileExplorer />` 的 Props、受控/非受控模式、事件回调、Ref 命令句柄与业务扩展点命名，确保 M1 ~ M4 内部实现不写死结构、M5 无返工接入。

---

## 一、核心类型约定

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

| 分组 | Prop 名称 | 类型 | 默认值 | 落地里程碑 | 说明 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **数据源** | `adapter` | `FileSystemAdapter` | **必填** | 已落地 | 文件系统适配器（由消费方显式传入，无内置假数据兜底；演示或离线场景可使用 `@win-explorer/core` 的 `MemoryAdapter`） |
| **主题外观** | `theme` | `ThemePreset` | `"win11-light"` | 已落地 | 主题预设（浅色 / 深色） |
| | `material` | `MaterialPreset` | `"mica"` | 已落地 | 顶栏与侧栏材质（`mica` / `solid`） |
| | `density` | `ExplorerDensity` | `"normal"` | 已落地 | 布局密度（`normal` / `compact`） |
| | `className` | `string` | `undefined` | 已落地 | 外层 `.we-root` 容器自定义类名 |
| **路径导航** | `initialPath` | `string` | `"/"` | 已落地 | 非受控模式初始打开路径 |
| | `path` | `string` | `undefined` | M5 | 受控当前路径（传入后由外部主导路径变更） |
| | `onNavigate` | `(path: string) => void` | `undefined` | M5 | 路径变更时通知外部（非受控通知 / 受控回调） |
| **视图模式** | `defaultViewMode` | `ExplorerViewMode` | `"details"` | **M1** | 非受控模式初始视图 |
| | `viewMode` | `ExplorerViewMode` | `undefined` | **M1** | 受控当前视图模式 |
| | `onViewModeChange` | `(mode: ExplorerViewMode) => void` | `undefined` | **M1** | 视图切换时触发 |
| **选中状态** | `selectedPaths` | `readonly string[]` | `undefined` | M5 | 受控选中路径列表 |
| | `onSelectionChange` | `(items: FileItem[]) => void` | `undefined` | M2 / M5 | 选中集合变化时触发 |
| **核心事件** | `onOpenFile` | `(item: FileItem) => void` | `undefined` | **M1** | 双击或回车打开普通文件时触发 |
| | `onError` | `(error: FinderError) => void` | `undefined` | M5 | 目录加载或文件操作失败时通知外部 |
| **高级插槽** | `children` | `ReactNode` | `undefined` | 已落地 | 可选自定义内容区；未传入时渲染内置文件视图（不推荐常规业务覆盖） |

---

## 三、Ref 命令句柄规划（M5 落地）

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

## 四、业务扩展点规划（M5 落地，M1 预留结构）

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
