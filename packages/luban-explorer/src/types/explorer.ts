import type { FileItem, FileSystemAdapter } from "@win-explorer/core";
import type { ReactNode } from "react";
import type { LubanFileExplorerErrorHandler } from "../errors/ExplorerErrorContext";
import type { LubanExplorerAdapter } from "./adapter";

/** LUBAN 版支持的文件视图模式（分栏视图将在 P2 实现） */
export type LubanViewMode =
  | "large-icons"
  | "medium-icons"
  | "small-icons"
  | "list"
  | "details"
  | "columns";

/** LUBAN 版布局模式：独立窗口或内嵌业务页面 */
export type LubanLayoutMode = "window" | "embedded";

/** 命令栏主业务按钮下拉菜单项 */
export interface LubanPrimaryActionItem {
  id: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  onSelect: (context: { currentPath: string; selectedItems: FileItem[] }) => void;
}

/** 命令栏主业务按钮扩展位（支持普通点击按钮或类似 Ant Design Dropdown 的下拉菜单按钮） */
export interface LubanPrimaryAction {
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  onClick?: (context: { currentPath: string; selectedItems: FileItem[] }) => void;
  /** 传入下拉菜单项时呈现下拉按钮形态，点击展开菜单 */
  items?: readonly LubanPrimaryActionItem[];
}

/** `<LubanFileExplorer />` 对外属性 */
export interface LubanFileExplorerProps {
  /** 基础文件系统适配器（必填，来自 @win-explorer/core） */
  adapter: FileSystemAdapter;
  /** LUBAN 版扩展能力适配器（可选；未接入的能力自动隐藏或禁用） */
  lubanAdapter?: LubanExplorerAdapter;
  /** 初始路径，默认为 "/" */
  initialPath?: string;
  /** 窗口标题，仅在 layoutMode="window" 时展示 */
  title?: string;
  /** 布局模式：window 为独立窗口（含标题栏与默认展开的左侧栏），embedded 适配业务网页内嵌 */
  layoutMode?: LubanLayoutMode;
  /** 默认是否显示左侧边栏（不传时：window 为 true，embedded 为 false） */
  defaultSidebarOpen?: boolean;
  /** 默认是否显示右侧预览与详情面板 */
  defaultPreviewOpen?: boolean;
  /** 默认是否显示隐藏文件 */
  defaultShowHidden?: boolean;
  /** 受控视图模式 */
  viewMode?: LubanViewMode;
  /** 非受控初始视图模式 */
  defaultViewMode?: LubanViewMode;
  /** 视图模式变化回调 */
  onViewModeChange?: (mode: LubanViewMode) => void;
  /** 命令栏主业务按钮扩展位（如产品稿里的“WebApp Pro”按钮，不写死在组件内部） */
  primaryAction?: LubanPrimaryAction;
  /** 窗口控制按钮回调（仅 layoutMode="window" 且传入时显示对应行为） */
  onWindowMinimize?: () => void;
  onWindowMaximize?: () => void;
  onWindowClose?: () => void;
  /** 双击或打开普通文件时触发 */
  onOpenFile?: (item: FileItem) => void;
  /** 选中项变化回调 */
  onSelectionChange?: (items: FileItem[]) => void;
  /** 导航路径变化回调 */
  onNavigate?: (path: string) => void;
  /** 错误处理回调；返回 `false` 时隐藏内置错误轻提示，由宿主接管 */
  onError?: LubanFileExplorerErrorHandler;
  /** 自定义外层类名 */
  className?: string;
}
