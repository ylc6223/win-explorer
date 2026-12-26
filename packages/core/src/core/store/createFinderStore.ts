import { createStore } from "zustand/vanilla";
import type { StoreApi } from "zustand/vanilla";

import { getCapabilities } from "../capabilities.js";
import type { SelectionMode } from "../config.js";
import type { NameRules } from "../naming.js";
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
  /** 启动适配器监听并确保当前目录开始加载（可重复调用，方便与 React 挂载副作用配合） */
  start(): void;
  /** 中止进行中的请求、取消文件监听，并按 disposeAdapter 配置决定是否释放适配器 */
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
  /**
   * 新建和重命名使用的文件名规则，默认 `"posix"`。
   * `"windows"` 会先去掉首尾空格，再拦截 Windows 非法字符、设备保留名和末尾句点。
   */
  nameRules?: NameRules;
  /**
   * 未指定名称时新建文件、文件夹使用的默认名称，重名时自动加编号。
   * 默认 `{ file: "untitled.txt", directory: "untitled folder" }`（沿用上游），界面层可以换成本地化名称。
   */
  defaultNames?: { file?: string; directory?: string };
  /**
   * 选择模式，默认 `"multiple"`。`"single"` 时加选、连选、框选、全选都只保留一项；
   * `"none"` 时选区始终为空，只移动键盘焦点。
   */
  selectionMode?: SelectionMode;
  /** 是否在创建时立即加载初始目录，默认为 true */
  autoLoad?: boolean;
  /** 是否在创建时立即订阅 adapter.watch，默认 true；设为 false 时由 start() 启动监听 */
  autoWatch?: boolean;
  /** 调用 destroy() 时是否一并调用 adapter.dispose()，默认 true；由外部管理适配器生命周期时可设为 false */
  disposeAdapter?: boolean;
  /** 自定义 Store 实例唯一标识 */
  finderId?: string;
}

export type {
  FinderErrorContext,
  FinderOperation,
  OperationEvent,
  OperationResult,
} from "./context.js";

/**
 * 创建独立的文件管理器 Zustand Store 实例（无全局单例，支持多个窗口相互隔离）。
 *
 * 这里相当于整个 store 的“总装入口”，依次完成 5 件事：
 * 1. 整理数据源（单个 adapter 或多个 locations）
 * 2. 创建内部运行上下文 ctx（存放请求控制器、定时器等无需触发界面刷新的对象）
 * 3. 把初始状态和 9 组按功能拆分的动作合并进同一个 Zustand store
 * 4. 探测当前适配器支持的能力，并按配置自动开启文件监听和加载初始目录
 * 5. 挂载 start / destroy 生命周期方法后返回
 */
export function createFinderStore(options: FinderStoreOptions = {}): FinderStoreApi {
  // 1. 整理挂载位置：如果只传了单个 adapter，就自动包装成 id 为 "default" 的位置
  const locations: Location[] =
    options.locations ??
    (options.adapter ? [{ id: "default", name: "Files", adapter: options.adapter }] : []);
  if (locations.length === 0) {
    throw new Error("createFinderStore requires an adapter or locations");
  }

  // 2. 创建内部运行上下文：存放进行中的请求、搜索防抖定时器、监听器取消函数等，
  //    这些对象不需要驱动界面重新渲染，放在普通闭包对象里即可
  const ctx = createStoreContext({
    concurrency: options.concurrency ?? 4,
    searchDebounceMs: options.searchDebounceMs ?? 250,
    nameRules: options.nameRules ?? "posix",
    defaultNames: {
      file: options.defaultNames?.file ?? "untitled.txt",
      directory: options.defaultNames?.directory ?? "untitled folder",
    },
    selectionMode: options.selectionMode ?? "multiple",
    onError: options.onError,
    onOperation: options.onOperation,
  });

  // 3. 创建纯 JS 的 Zustand store，并把初始状态与各个功能模块的方法拼装在一起
  const store = createStore<FinderStore>()((set, get) => {
    // 先创建被其他模块依赖的基础动作组：
    // - navigation、operations、tree 都需要读写目录缓存（cache）
    // - clipboard 执行粘贴时需要调用 operations 里的复制/移动方法
    const cache = createCacheActions(set, get, ctx);
    const navigation = createNavigationActions(set, get, ctx, cache);
    const operations = createOperationActions(set, get, ctx, cache);

    return {
      // 初始状态字段（当前路径、缓存、选区、历史记录、排序等）
      ...createInitialState({ ...options, locations }),
      // 目录加载、分页与缓存刷新
      ...cache,
      // 目录跳转、前进/后退、刷新、切换盘符
      ...navigation,
      // 新建、重命名、移动、复制、删除、写入、上传等文件写操作
      ...operations,
      // 单选、多选、Shift 区间连选、键盘焦点
      ...createSelectionActions(set, get, ctx.options.selectionMode),
      // 左侧目录树的展开与折叠
      ...createTreeActions(set, get, cache),
      // 行内重命名编辑态的开启与关闭
      ...createEditingActions(set),
      // 排序规则、显示隐藏文件、文件夹置顶等视图设置
      ...createViewActions(set),
      // 搜索关键词更新、防抖远程搜索与取消搜索
      ...createSearchActions(set, get, ctx),
      // 复制、剪切、粘贴与清空剪贴板
      ...createClipboardActions(set, get, operations),
    };
  });

  // 4. 根据初始激活位置的适配器，探测它支持哪些能力（例如能否删除、重命名、搜索），
  //    写入 capabilities 后，界面层可以据此决定哪些按钮可用或禁用
  const initial = store.getState();
  store.setState({
    capabilities: getCapabilities(
      (locations.find((l) => l.id === initial.currentLocationId) ?? locations[0])
        ?.adapter as FileSystemAdapter
    ),
  });

  // 提供手动启动入口：当外部关闭 autoLoad / autoWatch 时，可在组件挂载后再调用 start()
  const start = () => {
    subscribeWatch(store.getState, ctx, store.getState());
    void store.getState().loadDirectory(store.getState().currentPath);
  };

  // 默认在创建 store 时自动订阅文件变更监听
  if (options.autoWatch !== false) {
    subscribeWatch(store.getState, ctx, store.getState());
  }

  // 默认在创建 store 时自动加载初始目录
  if (options.autoLoad !== false) {
    void store.getState().loadDirectory(initial.currentPath);
  }

  // 5. 销毁清理：窗口关闭或组件卸载时调用，防止请求残留和内存泄漏
  const destroy = () => {
    // 中止所有尚未完成的目录加载请求
    for (const inflight of ctx.inflight.values()) inflight.controller.abort();
    ctx.inflight.clear();

    // 清除搜索防抖定时器，并中止正在进行的搜索请求
    if (ctx.search.timer !== undefined) clearTimeout(ctx.search.timer);
    ctx.search.controller?.abort();

    // 取消当前位置的适配器文件监听
    ctx.watchUnsub?.();
    ctx.watchUnsub = undefined;

    // 默认一并释放所有挂载位置的适配器资源（由外部托管适配器生命周期时可传 disposeAdapter: false）
    if (options.disposeAdapter !== false) {
      for (const location of store.getState().locations) {
        location.adapter.dispose?.();
      }
    }
  };

  // 将 start 和 destroy 挂到 Zustand store 实例上一起返回
  return Object.assign(store, { start, destroy });
}
