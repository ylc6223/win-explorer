import {
  type FileSystemAdapter,
  type FinderStore,
  type FinderStoreApi,
  type FinderStoreOptions,
  type SelectionMode,
  createFinderStore,
} from "@win-explorer/core";
import {
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

export interface FinderStoreProviderProps {
  /** 文件系统适配器，仅在首次挂载时生效；如需切换数据源，请变更组件 key */
  adapter: FileSystemAdapter;
  /** 首次挂载时的初始路径，默认为根目录 "/" */
  initialPath?: string;
  /** store 报告的错误（读取目录、搜索、文件操作失败），始终调用最新传入的函数 */
  onError?: FinderStoreOptions["onError"];
  /** 选择模式，仅首次挂载生效 */
  selectionMode?: SelectionMode;
  children: ReactNode;
}

/** Windows 资源管理器里新建项目的默认名称 */
const WINDOWS_DEFAULT_NAMES = { file: "新建 文本文档.txt", directory: "新建文件夹" };

// 默认值为 null，用来在自定义 Hook 中判断是否漏包了 FinderProvider
const FinderStoreContext = createContext<FinderStoreApi | null>(null);

function isDevEnvironment(): boolean {
  if (typeof process !== "undefined" && process.env) {
    return process.env.NODE_ENV !== "production";
  }
  return Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);
}

/**
 * 为当前资源管理器实例创建独立的 store，并在挂载与卸载时对称管理其生命周期。
 *
 * - 构造阶段不触发网络请求或监听订阅（autoLoad / autoWatch 均为 false），确保渲染纯净；
 * - 真正挂载后在 Effect 里调用 start()，卸载时调用 destroy()，安全兼容 React StrictMode；
 * - 外部传入的 adapter 由宿主管理生命周期，这里设置 disposeAdapter: false，卸载时不替宿主销毁。
 */
export function FinderStoreProvider({
  adapter,
  initialPath = "/",
  onError,
  selectionMode,
  children,
}: FinderStoreProviderProps) {
  const [initialAdapter] = useState(adapter);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const [store] = useState<FinderStoreApi>(() =>
    createFinderStore({
      adapter,
      initialPath,
      autoLoad: false,
      autoWatch: false,
      disposeAdapter: false,
      nameRules: "windows",
      defaultNames: WINDOWS_DEFAULT_NAMES,
      selectionMode,
      onError: (error, context) => onErrorRef.current?.(error, context),
    })
  );

  // 开发环境下提示 adapter 引用变更不会重建实例，引导统一通过 key 重置
  const warnedAdapterChangeRef = useRef(false);
  useEffect(() => {
    if (isDevEnvironment() && !warnedAdapterChangeRef.current && adapter !== initialAdapter) {
      warnedAdapterChangeRef.current = true;
      console.warn(
        "[FileExplorer] adapter 仅在首次挂载时生效；如需切换数据源或重置实例，请修改组件的 key。"
      );
    }
  }, [adapter, initialAdapter]);

  useEffect(() => {
    store.start();
    return () => {
      store.destroy();
    };
  }, [store]);

  // 使用 .Provider 写法以同时兼容 React 18 和 React 19
  return <FinderStoreContext.Provider value={store}>{children}</FinderStoreContext.Provider>;
}

/** 读取当前实例的 store 对象，常用于在事件回调中触发操作或一次性读取状态 */
export function useFinderStoreApi(): FinderStoreApi {
  const store = useContext(FinderStoreContext);
  if (!store) {
    throw new Error("useFinderStoreApi 必须在 <FinderProvider> 内使用");
  }
  return store;
}

/**
 * 按需订阅当前实例 store 中的部分数据（基于 React 原生 useSyncExternalStore）。
 *
 * 注意：selector 应尽量返回稳定的值（如原始字段或带缓存的 selector）；
 * 如果需要返回派生数组或新对象，请配合缓存 selector 或 useMemo 使用。
 */
export function useFinderStore<T>(selector: (state: FinderStore) => T): T {
  const store = useFinderStoreApi();
  return useSyncExternalStore(
    store.subscribe,
    () => selector(store.getState()),
    () => selector(store.getState())
  );
}
