import type { FinderError } from "./errors.js";
import { formatItemType } from "./fileType.js";
import { basename, isRoot } from "./path.js";
import { cacheFor } from "./store/context.js";
import type { ClipboardState, DirectoryState, FinderState } from "./store/state.js";
import type { FileItem, Location, SortDescriptor } from "./types.js";

const EMPTY_ITEMS: FileItem[] = [];

/** 获取当前激活的挂载位置 */
export const selectLocation = (state: FinderState): Location | undefined =>
  state.locations.find((l) => l.id === state.currentLocationId);

/** 获取指定路径（默认为当前目录）的目录缓存状态 */
export const selectDirectory = (
  state: FinderState,
  path: string = state.currentPath
): DirectoryState | undefined => cacheFor(state).directories[path];

/** 判断指定路径（默认为当前目录）是否处于加载中 */
export const selectIsLoading = (state: FinderState, path: string = state.currentPath): boolean =>
  selectDirectory(state, path)?.status === "loading";

/** 获取指定路径（默认为当前目录）最近一次加载的错误信息 */
export const selectDirectoryError = (
  state: FinderState,
  path: string = state.currentPath
): FinderError | null => selectDirectory(state, path)?.error ?? null;

/** 判断是否可以后退 */
export const selectCanGoBack = (state: FinderState): boolean => state.history.index > 0;

/** 判断是否可以前进 */
export const selectCanGoForward = (state: FinderState): boolean =>
  state.history.index < state.history.entries.length - 1;

/** 判断是否可以返回上级目录 */
export const selectCanGoUp = (state: FinderState): boolean => !isRoot(state.currentPath);

/** 判断目录是否分页且存在尚未加载的下一页 */
export const selectHasMore = (state: FinderState, path: string = state.currentPath): boolean => {
  const dir = selectDirectory(state, path);
  if (!dir?.cursor) return false;
  return dir.status !== "loading";
};

/** 根据路径从缓存中查询单个条目 */
export const selectItem = (state: FinderState, path: string): FileItem | undefined =>
  cacheFor(state).entries[path];

/**
 * 返回数组的 selector 必须对相同输入保持引用稳定，
 * 否则在配合 `useSyncExternalStore`（如 React 订阅）使用时会触发无限重渲染。
 * 以下缓存以读取的输入对象引用作为键。
 */
const childrenCache = new WeakMap<
  DirectoryState,
  { entries: Record<string, FileItem>; items: FileItem[] }
>();

/** 读取某个目录下已加载的子项名称（默认当前位置），用于同名检测 */
export const selectChildNames = (
  state: FinderState,
  dir: string,
  locationId: string = state.currentLocationId
): string[] => (cacheFor(state, locationId).directories[dir]?.paths ?? []).map(basename);

/** 从缓存中获取指定目录的原始子项列表（未排序、未过滤） */
export const selectChildren = (state: FinderState, path: string): FileItem[] => {
  const cache = cacheFor(state);
  const dir = cache.directories[path];
  if (!dir) return EMPTY_ITEMS;
  const cached = childrenCache.get(dir);
  if (cached && cached.entries === cache.entries) return cached.items;
  const items: FileItem[] = [];
  for (const p of dir.paths) {
    const item = cache.entries[p];
    if (item) items.push(item);
  }
  childrenCache.set(dir, { entries: cache.entries, items });
  return items;
};

const selectedCache = new WeakMap<
  ReadonlySet<string>,
  { entries: Record<string, FileItem>; items: FileItem[] }
>();

/** 获取当前选中的所有有效条目列表 */
export const selectSelectedItems = (state: FinderState): FileItem[] => {
  const cache = cacheFor(state);
  const cached = selectedCache.get(state.selectedPaths);
  if (cached && cached.entries === cache.entries) return cached.items;
  const items: FileItem[] = [];
  for (const p of state.selectedPaths) {
    const item = cache.entries[p];
    if (item) items.push(item);
  }
  selectedCache.set(state.selectedPaths, { entries: cache.entries, items });
  return items;
};

/** 当前选中项的统计摘要 */
export interface SelectionSummary {
  /** 当前选中条目总数（仅统计缓存中有效存在的条目） */
  count: number;
  /** 选中条目是否全部为普通文件（至少 1 项且不含目录） */
  allFiles: boolean;
  /** 仅当全部为普通文件且每项均有有效数字 size 时的累计字节数，否则为 null */
  totalSize: number | null;
}

const EMPTY_SELECTION_SUMMARY: SelectionSummary = Object.freeze({
  count: 0,
  allFiles: false,
  totalSize: null,
});

const selectionSummaryCache = new WeakMap<FileItem[], SelectionSummary>();

/**
 * 统计当前选中项的数量与文件总大小（对齐 Windows 11 规则：只要包含目录就不显示总大小）。
 * 返回值按 selectSelectedItems 数组引用缓存，保证订阅时引用稳定。
 */
export const selectSelectionSummary = (state: FinderState): SelectionSummary => {
  const items = selectSelectedItems(state);
  if (items.length === 0) return EMPTY_SELECTION_SUMMARY;
  const cached = selectionSummaryCache.get(items);
  if (cached) return cached;

  let allFiles = true;
  let hasAllSizes = true;
  let totalSize = 0;
  for (const item of items) {
    if (item.kind !== "file") {
      allFiles = false;
      hasAllSizes = false;
      break;
    }
    if (typeof item.size === "number" && Number.isFinite(item.size)) {
      totalSize += item.size;
    } else {
      hasAllSizes = false;
    }
  }

  const summary: SelectionSummary = {
    count: items.length,
    allFiles,
    totalSize: allFiles && hasAllSizes ? totalSize : null,
  };
  selectionSummaryCache.set(items, summary);
  return summary;
};

const cutPathSets = new WeakMap<ClipboardState, ReadonlySet<string>>();

/**
 * 判断条目是否处于“已剪切、等待粘贴”状态，用于把它显示成半透明。
 * 每一行都会调用一次，所以剪贴板里的路径只在剪贴板变化时转成一次 Set。
 */
export const selectIsCut = (state: FinderState, path: string): boolean => {
  const clipboard = state.clipboard;
  if (clipboard?.mode !== "cut" || clipboard.locationId !== state.currentLocationId) return false;
  let paths = cutPathSets.get(clipboard);
  if (!paths) {
    paths = new Set(clipboard.paths);
    cutPathSets.set(clipboard, paths);
  }
  return paths.has(path);
};

/** 判断指定路径当前是否处于进行中的文件操作里（如删除、移动、上传等） */
export const selectIsPending = (state: FinderState, path: string): boolean => {
  for (const op of Object.values(state.pendingOperations)) {
    if (op.paths.includes(path)) return true;
  }
  return false;
};

/** 路径面包屑节点 */
export interface Breadcrumb {
  /** 与 `path` 相同，便于集合组件作为唯一键使用 */
  id: string;
  /** 该节点对应的完整规范路径 */
  path: string;
  /** 该层级的显示名称（根目录为空字符串） */
  name: string;
  /** 是否为根目录节点 */
  isRoot: boolean;
  /** 是否为当前所在目录 */
  isCurrent: boolean;
}

const MAX_BREADCRUMB_CACHE = 256;
const breadcrumbCache = new Map<string, Breadcrumb[]>();

/** 将指定路径（默认为当前目录）拆分为面包屑导航数组，带定长 LRU 缓存 */
export const selectBreadcrumbs = (
  state: FinderState,
  path: string = state.currentPath
): Breadcrumb[] => {
  const cached = breadcrumbCache.get(path);
  if (cached) return cached;
  const crumbs: Breadcrumb[] = [
    { id: "/", path: "/", name: "", isRoot: true, isCurrent: path === "/" },
  ];
  if (path !== "/") {
    let current = "";
    for (const segment of path.split("/").slice(1)) {
      current += `/${segment}`;
      crumbs.push({
        id: current,
        path: current,
        name: segment,
        isRoot: false,
        isCurrent: current === path,
      });
    }
  }
  if (breadcrumbCache.size >= MAX_BREADCRUMB_CACHE) {
    const oldestKey = breadcrumbCache.keys().next().value;
    if (oldestKey !== undefined) {
      breadcrumbCache.delete(oldestKey);
    }
  }
  breadcrumbCache.set(path, crumbs);
  return crumbs;
};

// ---- 排序与过滤 -----------------------------------------------------------

/** 支持自然数字顺序且大小写不敏感的名称比较器 */
const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

/** 按排序规则比较两个文件/目录条目的先后顺序 */
export function compareItems(
  a: FileItem,
  b: FileItem,
  sort: SortDescriptor,
  foldersFirst: boolean
): number {
  if (foldersFirst && a.kind !== b.kind) {
    return a.kind === "directory" ? -1 : 1;
  }
  let result = 0;
  switch (sort.column) {
    case "name": {
      result = collator.compare(a.name, b.name);
      break;
    }
    case "size": {
      result = (a.size ?? -1) - (b.size ?? -1);
      break;
    }
    case "modifiedAt": {
      result = (a.modifiedAt ?? 0) - (b.modifiedAt ?? 0);
      break;
    }
    case "kind": {
      result =
        collator.compare(a.kind, b.kind) || collator.compare(formatItemType(a), formatItemType(b));
      break;
    }
    default: {
      // 上述分支已穷尽 `sort.column`，兜底按下方名称规则决定顺序
      result = 0;
      break;
    }
  }
  if (result === 0) result = collator.compare(a.name, b.name);
  return sort.direction === "ascending" ? result : -result;
}

/** 返回按指定规则排序后的新条目数组（不修改原数组） */
export function sortItems(
  items: FileItem[],
  sort: SortDescriptor,
  foldersFirst: boolean
): FileItem[] {
  return [...items].sort((a, b) => compareItems(a, b, sort, foldersFirst));
}

/** 浅比较两个数组的长度与每个元素引用是否一致 */
function shallowArrayEqual<T>(a: readonly T[], b: readonly T[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * 创建一个带记忆化的可见条目 selector，用于获取目录经过滤与排序后的条目列表。
 * 每个订阅者应持有独立实例：在底层条目、排序规则、隐藏文件开关或搜索词未变化前，
 * 始终返回相同的数组引用。
 */
export function createVisibleItemsSelector() {
  let lastItems: FileItem[] = [];
  let lastKey = "";
  let lastOutput: FileItem[] = EMPTY_ITEMS;

  return (state: FinderState, path: string = state.currentPath): FileItem[] => {
    const cache = cacheFor(state);
    const useSearch = path === state.currentPath && state.search.results !== null;
    const source = useSearch
      ? (state.search.results as string[])
      : (cache.directories[path]?.paths ?? []);
    const items: FileItem[] = [];
    for (const p of source) {
      const item = cache.entries[p];
      if (item) items.push(item);
    }
    const query =
      path === state.currentPath && !useSearch ? state.search.query.trim().toLowerCase() : "";
    const key = `${sortKey(state.sort)}|${state.foldersFirst}|${state.showHidden}|${query}`;
    if (key === lastKey && shallowArrayEqual(items, lastItems)) {
      return lastOutput;
    }
    lastItems = items;
    lastKey = key;
    let filtered = state.showHidden ? items : items.filter((item) => !state.isHidden(item));
    if (query) {
      filtered = filtered.filter((item) => item.name.toLowerCase().includes(query));
    }
    lastOutput = sortItems(filtered, state.sort, state.foldersFirst);
    return lastOutput;
  };
}

/** 生成排序描述符的字符串缓存键 */
function sortKey(sort: SortDescriptor) {
  return `${sort.column}:${sort.direction}`;
}

/** 获取路径对应的显示名称（`basename` 的语义别名） */
export function nameOf(path: string): string {
  return basename(path);
}
