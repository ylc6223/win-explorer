import {
  type FileSystemAdapter,
  type FinderStore,
  type FinderStoreApi,
  createFinderStore,
} from "@win-explorer/core";
import {
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";

export interface FinderStoreProviderProps {
  /** 文件系统适配器（由消费方显式传入，不内置假数据兜底） */
  adapter: FileSystemAdapter;
  /** 初始打开路径，默认为根目录 "/" */
  initialPath?: string;
  children: ReactNode;
}

const FinderStoreContext = createContext<FinderStoreApi | null>(null);

/**
 * 为单个资源管理器实例创建并管理隔离的 FinderStore 生命周期。
 * Context 值直接指向稳定的 FinderStoreApi 引用，不随 UI 展示态或外部回调变化而触发订阅者重渲染。
 */
export function FinderStoreProvider({
  adapter,
  initialPath = "/",
  children,
}: FinderStoreProviderProps) {
  const initialPathRef = useRef(initialPath);
  const store = useMemo(
    () =>
      createFinderStore({
        adapter,
        initialPath: initialPathRef.current,
        autoLoad: true,
      }),
    [adapter]
  );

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

  return <FinderStoreContext.Provider value={store}>{children}</FinderStoreContext.Provider>;
}

/** 获取当前实例隔离的 FinderStoreApi（用于命令派发与一次性读取） */
export function useFinderStoreApi(): FinderStoreApi {
  const store = useContext(FinderStoreContext);
  if (!store) {
    throw new Error("useFinderStoreApi 必须在 <FinderProvider> 内使用");
  }
  return store;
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
