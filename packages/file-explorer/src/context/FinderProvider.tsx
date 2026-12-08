import type { FileItem, FileSystemAdapter } from "@win-explorer/core";
import type { ReactNode } from "react";
import { type ExplorerViewMode, ExplorerViewProvider } from "./ExplorerViewContext";
import { FinderStoreProvider } from "./FinderStoreContext";

export interface FinderProviderProps {
  /** 文件系统适配器（由消费方显式传入，不内置假数据兜底） */
  adapter: FileSystemAdapter;
  /** 初始打开路径，默认为根目录 "/" */
  initialPath?: string;
  /** 受控视图模式 */
  viewMode?: ExplorerViewMode;
  /** 非受控初始视图模式，默认为 "details" */
  defaultViewMode?: ExplorerViewMode;
  /** 视图模式切换回调 */
  onViewModeChange?: (mode: ExplorerViewMode) => void;
  /** 打开普通文件回调 */
  onOpenFile?: (item: FileItem) => void;
  children: ReactNode;
}

/**
 * 组合单个资源管理器实例的核心引擎 Store 上下文与 UI 展示态上下文。
 * 对外保持单一入口，内部按变化频率隔离两层 Context。
 */
export function FinderProvider({
  adapter,
  initialPath = "/",
  viewMode,
  defaultViewMode = "details",
  onViewModeChange,
  onOpenFile,
  children,
}: FinderProviderProps) {
  return (
    <FinderStoreProvider adapter={adapter} initialPath={initialPath}>
      <ExplorerViewProvider
        viewMode={viewMode}
        defaultViewMode={defaultViewMode}
        onViewModeChange={onViewModeChange}
        onOpenFile={onOpenFile}
      >
        {children}
      </ExplorerViewProvider>
    </FinderStoreProvider>
  );
}
