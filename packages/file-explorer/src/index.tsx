import type { FileItem, FileSystemAdapter } from "@win-explorer/core";
import {
  type MaterialPreset,
  type ThemePreset,
  WinPortalProvider,
  cn,
  useThemeTransitionGuard,
} from "@win-explorer/ui";
import { type ReactNode, useRef } from "react";
import { ExplorerLayout } from "./components/ExplorerLayout";
import { ExplorerOperationsProvider, type ExplorerViewMode, FinderProvider } from "./context";
import { ExplorerToastProvider } from "./context/ExplorerToastContext";

export type { ExplorerViewMode } from "./context";

export type ExplorerDensity = "normal" | "compact";

export interface FileExplorerProps {
  /** 文件系统适配器（必填，由外部应用显式传入） */
  adapter: FileSystemAdapter;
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
  /** 选中项集合变化时触发 */
  onSelectionChange?: (items: FileItem[]) => void;
  /** 自定义外层类名 */
  className?: string;
  /** 可选的自定义主内容区；未传入时默认渲染内置文件视图 */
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
  onSelectionChange,
  className,
  children,
}: FileExplorerProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  useThemeTransitionGuard(rootRef, theme, material);

  return (
    <div
      ref={rootRef}
      data-theme={theme}
      data-material={material}
      data-density={density}
      className={cn(
        "we-root we-explorer we:relative we:h-full we:w-full we:overflow-hidden",
        className
      )}
    >
      <WinPortalProvider theme={theme}>
        <FinderProvider
          adapter={adapter}
          initialPath={initialPath}
          viewMode={viewMode}
          defaultViewMode={defaultViewMode}
          onViewModeChange={onViewModeChange}
          onOpenFile={onOpenFile}
          onSelectionChange={onSelectionChange}
        >
          <ExplorerToastProvider>
            <ExplorerOperationsProvider>
              <ExplorerLayout>{children}</ExplorerLayout>
            </ExplorerOperationsProvider>
          </ExplorerToastProvider>
        </FinderProvider>
      </WinPortalProvider>
    </div>
  );
}
