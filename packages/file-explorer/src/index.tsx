import type { FileItem, FileSystemAdapter } from "@win-explorer/core";
import { type MaterialPreset, type ThemePreset, cn } from "@win-explorer/ui";
import type { ReactNode } from "react";
import { ExplorerLayout } from "./components/ExplorerLayout";
import { type ExplorerViewMode, FinderProvider } from "./context/FinderContext";

export {
  type ExplorerViewMode,
  FinderProvider,
  type FinderProviderProps,
  useFinderOpenFile,
  useFinderStore,
  useFinderStoreApi,
  useFinderViewMode,
} from "./context/FinderContext";

export type ExplorerDensity = "normal" | "compact";

export interface FileExplorerProps {
  /** 文件系统适配器；未传入时自动使用内置 Win11 Demo 内存适配器 */
  adapter?: FileSystemAdapter;
  /** 初始打开路径，默认为 "/" */
  initialPath?: string;
  /** 受控视图模式（"details" | "large-icons"） */
  viewMode?: ExplorerViewMode;
  /** 非受控初始视图模式，默认为 "details" */
  defaultViewMode?: ExplorerViewMode;
  /** 视图模式切换回调 */
  onViewModeChange?: (mode: ExplorerViewMode) => void;
  /** 主题预设（默认 win11-light） */
  theme?: ThemePreset;
  /** 顶部与左侧栏材质（默认 mica 柔和渐变模拟，可切换 solid 纯色） */
  material?: MaterialPreset;
  /** 每个资源管理器实例的布局密度，默认常规。 */
  density?: ExplorerDensity;
  /** 双击或打开普通文件时触发 */
  onOpenFile?: (item: FileItem) => void;
  /** 自定义外层类名 */
  className?: string;
  /** 可选主内容，渲染在当前实例的 FinderProvider 内；未传入时渲染内置视图。 */
  children?: ReactNode;
}

/**
 * Windows 11 风格 Web 文件管理器组件（支持多实例隔离与主题切换）
 */
export function FileExplorer({
  adapter,
  initialPath = "/",
  viewMode,
  defaultViewMode = "details",
  onViewModeChange,
  theme = "win11-light",
  material = "mica",
  density = "normal",
  onOpenFile,
  className,
  children,
}: FileExplorerProps) {
  return (
    <div
      data-theme={theme}
      data-material={material}
      data-density={density}
      className={cn("we-root we-explorer we:h-full we:w-full we:overflow-hidden", className)}
    >
      <FinderProvider
        adapter={adapter}
        initialPath={initialPath}
        viewMode={viewMode}
        defaultViewMode={defaultViewMode}
        onViewModeChange={onViewModeChange}
        onOpenFile={onOpenFile}
      >
        <ExplorerLayout>{children}</ExplorerLayout>
      </FinderProvider>
    </div>
  );
}
