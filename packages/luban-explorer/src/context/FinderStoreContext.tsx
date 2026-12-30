import {
  type FileItem,
  type FinderStore,
  type FinderStoreApi,
  createFinderStore,
  isHiddenName,
} from "@win-explorer/core";
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useExplorerError } from "../errors/ExplorerErrorContext";
import { type LubanFileSystemAdapter, getLubanMeta } from "../types";

export interface FinderStoreProviderProps {
  /**
   * 用来读写文件与扩展能力的数据源。
   * 它只在组件第一次渲染时生效；如果你想切换数据源，可以给组件换一个新的 `key`。
   */
  adapter: LubanFileSystemAdapter;
  /** 首次打开时默认显示的目录路径，不传则从根目录 `"/"` 开始。 */
  initialPath?: string;
  children: ReactNode;
}

/** 新建文件和文件夹时的默认名称。 */
const DEFAULT_NAMES = {
  file: "新建文本文档.txt",
  directory: "新建文件夹",
};

const FinderStoreContext = createContext<FinderStoreApi | null>(null);
const ExplorerAdapterContext = createContext<LubanFileSystemAdapter | null>(null);

/**
 * 记录文件发生变化的次数。
 * 每当有文件操作成功时，这个数字就会加 1，方便其他扩展模块知道数据变了、需要同步刷新。
 */
const MutationNotifierContext = createContext<() => void>(() => {});
export function useNotifyMutation() {
  return useContext(MutationNotifierContext);
}

const MutationSeqContext = createContext<number>(0);

/**
 * 判断某个文件或文件夹是否应该被隐藏。
 * 如果数据里明确标记了 `hidden`（true 或 false），就以它为准；否则按文件名规则判断。
 */
export function isHiddenItem(item: FileItem): boolean {
  const hidden = getLubanMeta(item)?.hidden;
  if (typeof hidden === "boolean") return hidden;
  return isHiddenName(item.name);
}

function isDevEnvironment(): boolean {
  if (typeof process !== "undefined" && process.env) {
    return process.env.NODE_ENV !== "production";
  }
  return Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);
}

/** 在开发模式下，如果传入的 `adapter` 在中途变了，在控制台提醒你一次。 */
function useWarnOnAdapterChange(adapter: LubanFileSystemAdapter): void {
  const [initialAdapter] = useState(adapter);
  const hasWarnedRef = useRef(false);

  useEffect(() => {
    if (!isDevEnvironment()) return;
    if (hasWarnedRef.current || adapter === initialAdapter) return;

    hasWarnedRef.current = true;
    console.warn(
      "[LubanFileExplorer] adapter 仅在首次挂载时生效；如需切换数据源或重置实例，请修改组件的 key。"
    );
  }, [adapter, initialAdapter]);
}

/**
 * 为当前文件管理器创建一个独立的 store，并在组件挂载时启动它、卸载时自动清理。
 */
export function FinderStoreProvider({
  adapter,
  initialPath = "/",
  children,
}: FinderStoreProviderProps) {
  const reportError = useExplorerError();
  const [mutationSeq, setMutationSeq] = useState(0);

  const notifyMutation = useCallback(() => setMutationSeq((seq) => seq + 1), []);
  const reportErrorRef = useRef(reportError);
  reportErrorRef.current = reportError;

  const [store] = useState<FinderStoreApi>(() =>
    createFinderStore({
      adapter,
      initialPath,
      autoLoad: false,
      autoWatch: false,
      disposeAdapter: false,
      nameRules: "windows",
      defaultNames: DEFAULT_NAMES,
      showHidden: false,
      isHidden: isHiddenItem,
      onError: (error, context) => reportErrorRef.current(error, context),
      onOperation: (event) => {
        if (event.result.ok.length > 0) {
          notifyMutation();
        }
      },
    })
  );

  useWarnOnAdapterChange(adapter);

  useEffect(() => {
    store.start();
    return () => {
      store.destroy();
    };
  }, [store]);

  return (
    <ExplorerAdapterContext.Provider value={adapter}>
      <FinderStoreContext.Provider value={store}>
        <MutationNotifierContext.Provider value={notifyMutation}>
          <MutationSeqContext.Provider value={mutationSeq}>{children}</MutationSeqContext.Provider>
        </MutationNotifierContext.Provider>
      </FinderStoreContext.Provider>
    </ExplorerAdapterContext.Provider>
  );
}

/** 获取当前实例传入的文件系统与扩展能力适配器。 */
export function useExplorerAdapter(): LubanFileSystemAdapter {
  const adapter = useContext(ExplorerAdapterContext);
  if (!adapter) {
    throw new Error("useExplorerAdapter 必须在 <FinderProvider> 内使用");
  }
  return adapter;
}

/**
 * 获取当前文件变更的计数。
 * 你可以在扩展模块里监听这个值，每当它变化时重新拉取或刷新相关数据。
 */
export function useFinderMutationSeq(): number {
  return useContext(MutationSeqContext);
}

/**
 * 获取当前实例的 store 对象。
 * 适合在事件处理函数里调用操作方法，或者临时读取一次最新状态，而不会触发组件重新渲染。
 */
export function useFinderStoreApi(): FinderStoreApi {
  const store = useContext(FinderStoreContext);
  if (!store) {
    throw new Error("useFinderStoreApi 必须在 <FinderProvider> 内使用");
  }
  return store;
}

/**
 * 从 store 中读取你需要的部分状态。
 * 只有当你选中的那部分数据发生变化时，组件才会重新渲染。
 */
export function useFinderStore<T>(selector: (state: FinderStore) => T): T {
  const store = useFinderStoreApi();
  const getSnapshot = () => selector(store.getState());
  return useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot);
}
