import {
  type FileItem,
  type FileSystemAdapter,
  type FinderStore,
  type FinderStoreApi,
  createFinderStore,
  createWin11DemoAdapter,
} from "@win-explorer/core";
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

/** 资源管理器视图模式（与 Windows 11 命名保持一致） */
export type ExplorerViewMode = "details" | "large-icons";

export interface FinderProviderProps {
  /** 文件系统适配器；未传入时自动使用内置 Win11 Demo 内存适配器 */
  adapter?: FileSystemAdapter;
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

interface FinderContextValue {
  store: FinderStoreApi;
  viewMode: ExplorerViewMode;
  setViewMode: (mode: ExplorerViewMode) => void;
  onOpenFile?: (item: FileItem) => void;
}

const FinderContext = createContext<FinderContextValue | null>(null);

export function FinderProvider({
  adapter,
  initialPath = "/",
  viewMode: controlledViewMode,
  defaultViewMode = "details",
  onViewModeChange,
  onOpenFile,
  children,
}: FinderProviderProps) {
  const [uncontrolledViewMode, setUncontrolledViewMode] =
    useState<ExplorerViewMode>(defaultViewMode);
  const viewMode = controlledViewMode ?? uncontrolledViewMode;

  const setViewMode = useCallback(
    (nextMode: ExplorerViewMode) => {
      if (controlledViewMode === undefined) {
        setUncontrolledViewMode(nextMode);
      }
      onViewModeChange?.(nextMode);
    },
    [controlledViewMode, onViewModeChange]
  );

  const store = useMemo(() => {
    const resolvedAdapter = adapter ?? createWin11DemoAdapter();
    return createFinderStore({
      adapter: resolvedAdapter,
      initialPath,
      autoLoad: true,
    });
  }, [adapter, initialPath]);

  const activeStore = useRef<FinderStoreApi | null>(null);
  useEffect(() => {
    activeStore.current = store;
    return () => {
      activeStore.current = null;
      // StrictMode 会立即重新挂载同一 Effect，等这一轮结束再释放真正退出的实例。
      queueMicrotask(() => {
        if (activeStore.current !== store) store.destroy();
      });
    };
  }, [store]);

  const contextValue = useMemo<FinderContextValue>(
    () => ({ store, viewMode, setViewMode, onOpenFile }),
    [store, viewMode, setViewMode, onOpenFile]
  );

  return <FinderContext.Provider value={contextValue}>{children}</FinderContext.Provider>;
}

/** 获取当前实例隔离的 FinderStoreApi（用于命令派发与一次性读取） */
export function useFinderStoreApi(): FinderStoreApi {
  const ctx = useContext(FinderContext);
  if (!ctx) {
    throw new Error("useFinderStoreApi 必须在 <FinderProvider> 内使用");
  }
  return ctx.store;
}

/** 获取当前实例绑定的 onOpenFile 回调 */
export function useFinderOpenFile(): ((item: FileItem) => void) | undefined {
  const ctx = useContext(FinderContext);
  if (!ctx) {
    throw new Error("useFinderOpenFile 必须在 <FinderProvider> 内使用");
  }
  return ctx.onOpenFile;
}

/** 获取并切换当前实例的视图模式（支持受控与非受控） */
export function useFinderViewMode(): [ExplorerViewMode, (mode: ExplorerViewMode) => void] {
  const ctx = useContext(FinderContext);
  if (!ctx) {
    throw new Error("useFinderViewMode 必须在 <FinderProvider> 内使用");
  }
  return [ctx.viewMode, ctx.setViewMode];
}

/**
 * 订阅当前实例的 FinderStore 状态片段（基于 React 原生 useSyncExternalStore）。
 * 注意：selector 应返回稳定引用（原始字段或基础类型），派生数组请配合 useMemo 使用。
 */
export function useFinderStore<T>(selector: (state: FinderStore) => T): T {
  const store = useFinderStoreApi();
  return useSyncExternalStore(
    store.subscribe,
    () => selector(store.getState()),
    () => selector(store.getState())
  );
}
