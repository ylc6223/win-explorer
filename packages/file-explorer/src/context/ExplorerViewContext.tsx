import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/** 资源管理器视图模式（与 Windows 11 命名保持一致） */
export type ExplorerViewMode = "details" | "large-icons";

export interface ExplorerViewProviderProps {
  /** 受控视图模式 */
  viewMode?: ExplorerViewMode;
  /** 非受控初始视图模式，默认为 "details" */
  defaultViewMode?: ExplorerViewMode;
  /** 视图模式切换回调 */
  onViewModeChange?: (mode: ExplorerViewMode) => void;
  children: ReactNode;
}

interface ExplorerViewContextValue {
  viewMode: ExplorerViewMode;
  setViewMode: (mode: ExplorerViewMode) => void;
}

const ExplorerViewContext = createContext<ExplorerViewContextValue | null>(null);

/**
 * 管理单个资源管理器实例的视图展示态（如 details / large-icons，支持受控与非受控）。
 *
 * 与 core 中的排序状态区分：排序参与核心列表计算，归属 core；
 * 视图模式属于纯界面展示切换，因此由这一层 React Context 独立维护。
 */
export function ExplorerViewProvider({
  viewMode: controlledViewMode,
  defaultViewMode = "details",
  onViewModeChange,
  children,
}: ExplorerViewProviderProps) {
  const [uncontrolledViewMode, setUncontrolledViewMode] =
    useState<ExplorerViewMode>(defaultViewMode);
  const isControlled = controlledViewMode !== undefined;
  const viewMode = isControlled ? controlledViewMode : uncontrolledViewMode;

  const currentViewModeRef = useRef(viewMode);
  const onViewModeChangeRef = useRef(onViewModeChange);
  useIsomorphicLayoutEffect(() => {
    currentViewModeRef.current = viewMode;
    onViewModeChangeRef.current = onViewModeChange;
  }, [viewMode, onViewModeChange]);

  const setViewMode = useCallback(
    (nextMode: ExplorerViewMode) => {
      if (nextMode === currentViewModeRef.current) return;
      if (!isControlled) {
        setUncontrolledViewMode(nextMode);
      }
      onViewModeChangeRef.current?.(nextMode);
    },
    [isControlled]
  );

  const contextValue = useMemo<ExplorerViewContextValue>(
    () => ({ viewMode, setViewMode }),
    [viewMode, setViewMode]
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
