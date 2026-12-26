import type {
  FileItem,
  FileSystemAdapter,
  FinderStoreOptions,
  SelectionMode,
} from "@win-explorer/core";
import type { ReactNode } from "react";
import { ExplorerEventsProvider } from "./ExplorerEventsContext";
import { type ExplorerViewMode, ExplorerViewProvider } from "./ExplorerViewContext";
import { FinderStoreProvider } from "./FinderStoreContext";

export interface FinderProviderProps {
  /** 文件系统适配器，由外部应用传入；仅首次挂载生效，切换请变更 key */
  adapter: FileSystemAdapter;
  /** 首次打开时的初始路径，默认为根目录 "/" */
  initialPath?: string;
  /** 受控视图模式，传入后由外部控制当前视图 */
  viewMode?: ExplorerViewMode;
  /** 非受控模式的初始视图，默认为 "details" */
  defaultViewMode?: ExplorerViewMode;
  /** 视图模式变化时的回调 */
  onViewModeChange?: (mode: ExplorerViewMode) => void;
  /** 用户打开普通文件时的回调 */
  onOpenFile?: (item: FileItem) => void;
  /** 选中项集合变化时的回调 */
  onSelectionChange?: (items: FileItem[]) => void;
  /** store 报告的错误 */
  onStoreError?: FinderStoreOptions["onError"];
  /** 选择模式，仅首次挂载生效 */
  selectionMode?: SelectionMode;
  children: ReactNode;
}

/**
 * 单个资源管理器实例的统一上下文入口（包内部使用）。
 *
 * 内部拆成三层相互独立的 Provider：
 * 1. FinderStoreProvider：提供稳定的 core store 引用并对称管理启动与清理；
 * 2. ExplorerViewProvider：管理会随交互变化的视图模式；
 * 3. ExplorerEventsProvider：向下传递引用永不变化的外部事件回调。
 */
export function FinderProvider({
  adapter,
  initialPath = "/",
  viewMode,
  defaultViewMode = "details",
  onViewModeChange,
  onOpenFile,
  onSelectionChange,
  onStoreError,
  selectionMode,
  children,
}: FinderProviderProps) {
  return (
    <FinderStoreProvider
      adapter={adapter}
      initialPath={initialPath}
      selectionMode={selectionMode}
      onError={onStoreError}
    >
      <ExplorerViewProvider
        viewMode={viewMode}
        defaultViewMode={defaultViewMode}
        onViewModeChange={onViewModeChange}
      >
        <ExplorerEventsProvider onOpenFile={onOpenFile} onSelectionChange={onSelectionChange}>
          {children}
        </ExplorerEventsProvider>
      </ExplorerViewProvider>
    </FinderStoreProvider>
  );
}
