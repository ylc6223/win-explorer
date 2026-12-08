import type { FileItem } from "@win-explorer/core";
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

/** 资源管理器视图模式（与 Windows 11 命名保持一致） */
export type ExplorerViewMode = "details" | "large-icons";

export interface ExplorerViewProviderProps {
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

interface ExplorerViewContextValue {
  viewMode: ExplorerViewMode;
  setViewMode: (mode: ExplorerViewMode) => void;
  onOpenFile?: (item: FileItem) => void;
}

const ExplorerViewContext = createContext<ExplorerViewContextValue | null>(null);

/**
 * 管理单个资源管理器实例的 React UI 展示态（如视图模式）与外部交互回调。
 * 通过 ref 稳定外部回调引用，避免宿主重渲染传入内联函数时导致订阅子树无意义重渲染。
 */
export function ExplorerViewProvider({
  viewMode: controlledViewMode,
  defaultViewMode = "details",
  onViewModeChange,
  onOpenFile,
  children,
}: ExplorerViewProviderProps) {
  const [uncontrolledViewMode, setUncontrolledViewMode] =
    useState<ExplorerViewMode>(defaultViewMode);
  const isControlled = controlledViewMode !== undefined;
  const viewMode = isControlled ? controlledViewMode : uncontrolledViewMode;

  const onViewModeChangeRef = useRef(onViewModeChange);
  useEffect(() => {
    onViewModeChangeRef.current = onViewModeChange;
  }, [onViewModeChange]);

  const setViewMode = useCallback(
    (nextMode: ExplorerViewMode) => {
      if (!isControlled) {
        setUncontrolledViewMode(nextMode);
      }
      onViewModeChangeRef.current?.(nextMode);
    },
    [isControlled]
  );

  const onOpenFileRef = useRef(onOpenFile);
  useEffect(() => {
    onOpenFileRef.current = onOpenFile;
  }, [onOpenFile]);

  const hasOnOpenFile = onOpenFile !== undefined;
  const stableOnOpenFile = useMemo(
    () =>
      hasOnOpenFile
        ? (item: FileItem) => {
            onOpenFileRef.current?.(item);
          }
        : undefined,
    [hasOnOpenFile]
  );

  const contextValue = useMemo<ExplorerViewContextValue>(
    () => ({ viewMode, setViewMode, onOpenFile: stableOnOpenFile }),
    [viewMode, setViewMode, stableOnOpenFile]
  );

  return (
    <ExplorerViewContext.Provider value={contextValue}>{children}</ExplorerViewContext.Provider>
  );
}

/** 获取并切换当前实例的视图模式（支持受控与非受控） */
export function useFinderViewMode(): [ExplorerViewMode, (mode: ExplorerViewMode) => void] {
  const ctx = useContext(ExplorerViewContext);
  if (!ctx) {
    throw new Error("useFinderViewMode 必须在 <FinderProvider> 内使用");
  }
  return [ctx.viewMode, ctx.setViewMode];
}

/** 获取当前实例绑定的 onOpenFile 回调 */
export function useFinderOpenFile(): ((item: FileItem) => void) | undefined {
  const ctx = useContext(ExplorerViewContext);
  if (!ctx) {
    throw new Error("useFinderOpenFile 必须在 <FinderProvider> 内使用");
  }
  return ctx.onOpenFile;
}
