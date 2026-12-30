import {
  DEFAULT_CONFIG,
  type FileItem,
  type FileSystemAdapter,
  type FinderConfig,
  type FinderStoreOptions,
  type SelectionMode,
} from "@win-explorer/core";
import {
  type MaterialPreset,
  type ThemePreset,
  WinPortalProvider,
  cn,
  useThemeTransitionGuard,
} from "@win-explorer/ui";
import { type ReactNode, useCallback, useMemo, useRef } from "react";
import { ExplorerLayout } from "./components/ExplorerLayout";
import {
  ExplorerOperationsProvider,
  type ExplorerViewMode,
  FinderProvider,
  useFinderOpenFile,
} from "./context";
import { ExplorerToastProvider } from "./context/ExplorerToastContext";
import { ExplorerErrorBoundary } from "./errors/ExplorerErrorBoundary";
import {
  ExplorerErrorProvider,
  type FileExplorerErrorHandler,
  useExplorerError,
} from "./errors/ExplorerErrorContext";

export type { ExplorerViewMode } from "./context";
export type { ExplorerErrorInfo, FileExplorerErrorHandler } from "./errors/ExplorerErrorContext";
export type { ExplorerErrorOperation } from "./errors/messages";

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
  /**
   * 选择模式（仅首次挂载生效），默认 `"multiple"`。
   * `"single"` 时 Ctrl / Shift 加选、框选、全选都只会选中一项；`"none"` 时不能选中条目。
   */
  selectionMode?: SelectionMode;
  /**
   * 出错时触发（读取目录、搜索、文件操作失败，以及组件内部渲染出错）。
   * 第二个参数说明是哪个操作、哪个位置、哪些路径出错，并附带内置提示的中文文案；
   * 返回 `false` 时不显示内置提示。
   */
  onError?: FileExplorerErrorHandler;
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
  selectionMode,
  onError,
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
        <ExplorerToastProvider>
          <ExplorerErrorProvider onError={onError}>
            <ExplorerInstance
              adapter={adapter}
              initialPath={initialPath}
              viewMode={viewMode}
              defaultViewMode={defaultViewMode}
              onViewModeChange={onViewModeChange}
              onOpenFile={onOpenFile}
              onSelectionChange={onSelectionChange}
              selectionMode={selectionMode}
            >
              {children}
            </ExplorerInstance>
          </ExplorerErrorProvider>
        </ExplorerToastProvider>
      </WinPortalProvider>
    </div>
  );
}

type ExplorerInstanceProps = Pick<
  FileExplorerProps,
  | "adapter"
  | "initialPath"
  | "viewMode"
  | "defaultViewMode"
  | "onViewModeChange"
  | "onOpenFile"
  | "onSelectionChange"
  | "selectionMode"
  | "children"
>;

/** 错误边界包住整个实例：点“重新加载”时连同 store 一起重建 */
function ExplorerInstance({ children, ...props }: ExplorerInstanceProps) {
  const reportError = useExplorerError();
  const handleRenderError = useCallback(
    (error: unknown) => reportError(error, { operation: "render", locationId: null, paths: [] }),
    [reportError]
  );
  const handleStoreError = useCallback<NonNullable<FinderStoreOptions["onError"]>>(
    (error, context) => reportError(error, context),
    [reportError]
  );

  return (
    <ExplorerErrorBoundary onRenderError={handleRenderError}>
      <FinderProvider {...props} onStoreError={handleStoreError}>
        <ExplorerCommandsBoundary selectionMode={props.selectionMode}>
          <ExplorerLayout>{children}</ExplorerLayout>
        </ExplorerCommandsBoundary>
      </FinderProvider>
    </ExplorerErrorBoundary>
  );
}

/** 把 Props 整理成 core 的 `FinderConfig`：选择模式，以及“打开普通文件”交给宿主的 onOpenFile */
function ExplorerCommandsBoundary({
  selectionMode = DEFAULT_CONFIG.selectionMode,
  children,
}: {
  selectionMode?: SelectionMode;
  children: ReactNode;
}) {
  const openFile = useFinderOpenFile();
  const config = useMemo<FinderConfig>(
    () => ({ ...DEFAULT_CONFIG, selectionMode, onOpen: openFile }),
    [openFile, selectionMode]
  );
  return <ExplorerOperationsProvider config={config}>{children}</ExplorerOperationsProvider>;
}
