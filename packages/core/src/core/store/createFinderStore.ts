import { createStore } from "zustand/vanilla";
import type { StoreApi } from "zustand/vanilla";

import { getCapabilities } from "../capabilities.js";
import type { FileItem, FileSystemAdapter, Location, SortDescriptor } from "../types.js";
import { createCacheActions } from "./cache.js";
import type { CacheActions } from "./cache.js";
import { createClipboardActions } from "./clipboard.js";
import type { ClipboardActions } from "./clipboard.js";
import { createStoreContext } from "./context.js";
import type { StoreCallbacks } from "./context.js";
import { createNavigationActions, subscribeWatch } from "./navigation.js";
import type { NavigationActions } from "./navigation.js";
import { createOperationActions } from "./operations.js";
import type { OperationActions } from "./operations.js";
import { createSearchActions } from "./search.js";
import type { SearchActions } from "./search.js";
import { createSelectionActions } from "./selection.js";
import type { SelectionActions } from "./selection.js";
import { createInitialState } from "./state.js";
import type { FinderState } from "./state.js";
import { createTreeActions } from "./tree.js";
import type { TreeActions } from "./tree.js";
import { createEditingActions, createViewActions } from "./view.js";
import type { EditingActions, ViewActions } from "./view.js";

/** Store 对外暴露的所有动作集合 */
export type FinderActions = NavigationActions &
  CacheActions &
  SelectionActions &
  TreeActions &
  EditingActions &
  ViewActions &
  SearchActions &
  ClipboardActions &
  OperationActions;

/** 完整的文件管理器 Store 类型（状态 + 动作） */
export type FinderStore = FinderState & FinderActions;

/** 扩展了生命周期控制方法（`start` / `destroy`）的 Zustand Store API */
export interface FinderStoreApi extends StoreApi<FinderStore> {
  /** 启动适配器监听并确保当前目录开始加载（幂等，可与 UI 副作用对称配合） */
  start(): void;
  /** 中止在途请求、取消监听，并按 disposeAdapter 配置决定是否释放适配器 */
  destroy(): void;
}

/** 创建 `FinderStore` 时的配置选项 */
export interface FinderStoreOptions extends StoreCallbacks {
  /** 单挂载位置的简写配置（自动生成 id 为 `"default"` 的位置） */
  adapter?: FileSystemAdapter;
  /** 多挂载位置列表（与 `adapter` 二选一） */
  locations?: Location[];
  /** 初始激活的位置 ID */
  initialLocationId?: string;
  /** 初始打开的目录路径 */
  initialPath?: string;
  /** 初始排序规则 */
  sort?: SortDescriptor;
  /** 初始是否显示隐藏文件 */
  showHidden?: boolean;
  /** 初始是否文件夹置顶 */
  foldersFirst?: boolean;
  /** 自定义隐藏文件判断函数 */
  isHidden?: (item: FileItem) => boolean;
  /** 批量操作时单个操作允许的最大并发适配器调用数，默认为 4 */
  concurrency?: number;
  /** `adapter.search` 远程搜索的防抖延迟（毫秒），默认为 250 */
  searchDebounceMs?: number;
  /** 是否在创建时立即加载初始目录，默认为 true */
  autoLoad?: boolean;
  /** 是否在创建时立即订阅 adapter.watch，默认 true；设为 false 时由 start() 启动监听 */
  autoWatch?: boolean;
  /** 调用 destroy() 时是否一并调用 adapter.dispose()，默认 true；由外部管理适配器生命周期时可设为 false */
  disposeAdapter?: boolean;
  /** 自定义 Store 实例唯一标识 */
  finderId?: string;
}

export type { OperationEvent, OperationResult } from "./context.js";

/** 创建独立的文件管理器 Zustand Store 实例（无全局单例，支持多实例隔离） */
export function createFinderStore(options: FinderStoreOptions = {}): FinderStoreApi {
  const locations: Location[] =
    options.locations ??
    (options.adapter ? [{ id: "default", name: "Files", adapter: options.adapter }] : []);
  if (locations.length === 0) {
    throw new Error("createFinderStore requires an adapter or locations");
  }

  const ctx = createStoreContext({
    concurrency: options.concurrency ?? 4,
    searchDebounceMs: options.searchDebounceMs ?? 250,
    onError: options.onError,
    onOperation: options.onOperation,
  });

  const store = createStore<FinderStore>()((set, get) => {
    const cache = createCacheActions(set, get, ctx);
    const navigation = createNavigationActions(set, get, ctx, cache);
    const operations = createOperationActions(set, get, ctx, cache);
    return {
      ...createInitialState({ ...options, locations }),
      ...cache,
      ...navigation,
      ...operations,
      ...createSelectionActions(set, get),
      ...createTreeActions(set, get, cache),
      ...createEditingActions(set),
      ...createViewActions(set),
      ...createSearchActions(set, get, ctx),
      ...createClipboardActions(set, get, operations),
    };
  });

  const initial = store.getState();
  store.setState({
    capabilities: getCapabilities(
      (locations.find((l) => l.id === initial.currentLocationId) ?? locations[0])
        ?.adapter as FileSystemAdapter
    ),
  });
  const start = () => {
    subscribeWatch(store.getState, ctx, store.getState());
    void store.getState().loadDirectory(store.getState().currentPath);
  };

  if (options.autoWatch !== false) {
    subscribeWatch(store.getState, ctx, store.getState());
  }

  if (options.autoLoad !== false) {
    void store.getState().loadDirectory(initial.currentPath);
  }

  const destroy = () => {
    for (const inflight of ctx.inflight.values()) inflight.controller.abort();
    ctx.inflight.clear();
    if (ctx.search.timer !== undefined) clearTimeout(ctx.search.timer);
    ctx.search.controller?.abort();
    ctx.watchUnsub?.();
    ctx.watchUnsub = undefined;
    if (options.disposeAdapter !== false) {
      for (const location of store.getState().locations) {
        location.adapter.dispose?.();
      }
    }
  };

  return Object.assign(store, { start, destroy });
}
