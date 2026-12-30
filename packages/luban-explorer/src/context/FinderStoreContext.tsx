import {
  type FileItem,
  type FileSystemAdapter,
  type FinderStore,
  type FinderStoreApi,
  type FinderStoreOptions,
  type SelectionMode,
  createFinderStore,
  isHiddenName,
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
import type { LubanFileMeta } from "../types";

export interface FinderStoreProviderProps {
  /** 文件系统适配器，仅在首次挂载时生效；如需切换数据源，请变更组件 key */
  adapter: FileSystemAdapter;
  /** 首次挂载时的初始路径，默认为根目录 "/" */
  initialPath?: string;
  /** 默认是否显示隐藏文件 */
  defaultShowHidden?: boolean;
  /** store 报告的错误（读取目录、搜索、文件操作失败），始终调用最新传入的函数 */
  onError?: FinderStoreOptions["onError"];
  /** 选择模式，仅首次挂载生效 */
  selectionMode?: SelectionMode;
  children: ReactNode;
}

/** LUBAN 版新建项目的默认名称 */
const LUBAN_DEFAULT_NAMES = { file: "新建文本文档.txt", directory: "新建文件夹" };

/**
 * 判断条目是否为隐藏文件/文件夹：
 * 优先读取 `FileItem.meta.hidden` 布尔字段；未提供时回退 `isHiddenName(item.name)`。
 */
export function isLubanHidden(item: FileItem): boolean {
  const hidden = (item.meta as LubanFileMeta | undefined)?.hidden;
  if (typeof hidden === "boolean") return hidden;
  return isHiddenName(item.name);
}

const FinderStoreContext = createContext<FinderStoreApi | null>(null);
/** 通用文件变更序号：任意文件操作成功（result.ok.length > 0）时递增，不与任何扩展业务绑定 */
const MutationSeqContext = createContext<number>(0);

function isDevEnvironment(): boolean {
  if (typeof process !== "undefined" && process.env) {
    return process.env.NODE_ENV !== "production";
  }
  return Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);
}

/**
 * 为当前 LUBAN 文件管理器实例创建独立的 store，并在挂载与卸载时对称管理其生命周期。
 */
export function FinderStoreProvider({
  adapter,
  initialPath = "/",
  defaultShowHidden = false,
  onError,
  selectionMode,
  children,
}: FinderStoreProviderProps) {
  const [initialAdapter] = useState(adapter);
  const [mutationSeq, setMutationSeq] = useState(0);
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
      defaultNames: LUBAN_DEFAULT_NAMES,
      showHidden: defaultShowHidden,
      isHidden: isLubanHidden,
      selectionMode,
      onError: (error, context) => onErrorRef.current?.(error, context),
      onOperation: (event) => {
        if (event.result.ok.length > 0) {
          setMutationSeq((seq) => seq + 1);
        }
      },
    })
  );

  const warnedAdapterChangeRef = useRef(false);
  useEffect(() => {
    if (isDevEnvironment() && !warnedAdapterChangeRef.current && adapter !== initialAdapter) {
      warnedAdapterChangeRef.current = true;
      console.warn(
        "[LubanFileExplorer] adapter 仅在首次挂载时生效；如需切换数据源或重置实例，请修改组件的 key。"
      );
    }
  }, [adapter, initialAdapter]);

  useEffect(() => {
    store.start();
    return () => {
      store.destroy();
    };
  }, [store]);

  return (
    <FinderStoreContext.Provider value={store}>
      <MutationSeqContext.Provider value={mutationSeq}>{children}</MutationSeqContext.Provider>
    </FinderStoreContext.Provider>
  );
}

/** 读取当前实例的通用文件变更序号（可选扩展模块按需监听以同步刷新数据） */
export function useFinderMutationSeq(): number {
  return useContext(MutationSeqContext);
}

/** 读取当前实例的 store 对象，常用于在事件回调中触发操作或一次性读取状态 */
export function useFinderStoreApi(): FinderStoreApi {
  const store = useContext(FinderStoreContext);
  if (!store) {
    throw new Error("useFinderStoreApi 必须在 <FinderProvider> 内使用");
  }
  return store;
}

/** 按需订阅当前实例 store 中的部分数据（基于 React 原生 useSyncExternalStore） */
export function useFinderStore<T>(selector: (state: FinderStore) => T): T {
  const store = useFinderStoreApi();
  return useSyncExternalStore(
    store.subscribe,
    () => selector(store.getState()),
    () => selector(store.getState())
  );
}
