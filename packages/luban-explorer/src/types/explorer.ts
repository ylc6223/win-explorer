import type { FileItem, FileSystemAdapter } from "@win-explorer/core";
import type { ReactNode } from "react";
import type { LubanFileExplorerErrorHandler } from "../errors/ExplorerErrorContext";
import type { LubanExplorerAdapter } from "./adapter";

/** LUBAN 版支持的文件视图模式 */
export type LubanViewMode =
  | "large-icons"
  | "medium-icons"
  | "small-icons"
  | "list"
  | "details"
  | "columns";

/** 命令栏业务扩展插槽上下文 */
export interface LubanCommandBarSlotContext {
  /** 当前打开的目录路径 */
  currentPath: string;
  /** 当前选中的条目列表（包含跨目录标签筛选中的条目） */
  selectedItems: FileItem[];
}

/** 命令栏业务扩展区渲染函数（位于“新建文件夹”与编辑按钮组之间） */
export type LubanCommandBarActionsRenderer = (context: LubanCommandBarSlotContext) => ReactNode;

/** `<LubanFileExplorer />` 对外属性（专注文件管理本体；独立窗口外壳请使用 `<LubanWindow />`） */
export interface LubanFileExplorerProps {
  /** 基础文件系统适配器（必填，来自 @win-explorer/core） */
  adapter: FileSystemAdapter;
  /** LUBAN 版扩展能力适配器（可选；未接入的能力自动隐藏或禁用） */
  lubanAdapter?: LubanExplorerAdapter;
  /** 初始路径，默认为 "/" */
  initialPath?: string;
  /** 默认是否显示左侧边栏（不传时：位于 `<LubanWindow>` 内默认为 true，独立内嵌时默认为 false） */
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
  /** 命令栏业务扩展区插槽（位于“新建文件夹”与编辑按钮组之间，接收当前路径与实时选中条目） */
  renderCommandBarActions?: LubanCommandBarActionsRenderer;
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
