import { NO_CAPABILITIES } from "../capabilities.js";
import type { FinderError } from "../errors.js";
import { isHiddenName } from "../naming.js";
import { normalizePath } from "../path.js";
import type { Capabilities, FileItem, Location, SortDescriptor } from "../types.js";

/** 目录加载状态 */
export type DirectoryStatus = "idle" | "loading" | "loaded" | "error";

/** 单个目录在缓存中的状态记录 */
export interface DirectoryState {
  /** 当前加载状态 */
  status: DirectoryStatus;
  /** 子项路径列表，按适配器返回顺序保存（未排序） */
  paths: string[];
  /** 分页游标，存在更多页面时有值 */
  cursor?: string;
  /** 已合并进 `paths` 的页数（刷新时会按相同深度重新拉取） */
  pages?: number;
  /** 最近一次加载失败时的错误 */
  error?: FinderError;
  /** 最近一次成功加载的时间戳（Unix 毫秒） */
  fetchedAt?: number;
  /** 是否已过期：为 true 时在后台重新加载期间仍继续展示旧的 `paths` */
  stale?: boolean;
}

/** 单个挂载位置下的本地缓存（条目字典 + 目录状态字典） */
export interface LocationCache {
  /** 按规范化路径索引的所有已知条目 */
  entries: Record<string, FileItem>;
  /** 按目录路径索引的目录加载状态 */
  directories: Record<string, DirectoryState>;
}

/** 导航历史记录项 */
export interface HistoryEntry {
  /** 所属挂载位置 ID */
  locationId: string;
  /** 访问的目录路径 */
  path: string;
}

/** 搜索执行状态 */
export type SearchStatus = "idle" | "searching" | "done" | "error";

/** 当前搜索状态 */
export interface SearchState {
  /** 搜索关键词 */
  query: string;
  /** 搜索执行状态 */
  status: SearchStatus;
  /** `adapter.search` 返回的匹配路径列表；为 `null` 时表示仅做本地前端过滤 */
  results: string[] | null;
  /** 搜索失败时的错误信息 */
  error?: FinderError;
}

/** 内部剪贴板状态（用于复制/剪切/粘贴） */
export interface ClipboardState {
  /** 剪贴板模式：复制或剪切 */
  mode: "copy" | "cut";
  /** 源条目所在的挂载位置 ID */
  locationId: string;
  /** 剪贴板中的条目路径列表 */
  paths: string[];
}

/** 异步文件操作类型 */
export type OperationType =
  | "createFile"
  | "createDirectory"
  | "rename"
  | "move"
  | "copy"
  | "delete"
  | "writeFile"
  | "upload";

/** 进行中的异步文件操作记录 */
export interface PendingOperation {
  /** 操作类型 */
  type: OperationType;
  /** 发起该操作的挂载位置 ID */
  locationId: string;
  /** 涉及的目标路径列表 */
  paths: string[];
  /** 操作开始时间戳（Unix 毫秒） */
  startedAt: number;
}

/** 文件管理器完整状态树 */
export interface FinderState {
  /** 每个 store 实例的唯一标识，用于识别拖拽载荷的来源 */
  finderId: string;
  /** 已注册的所有挂载位置 */
  locations: Location[];
  /** 当前激活的挂载位置 ID */
  currentLocationId: string;
  /** 当前位置对应的适配器能力集合 */
  capabilities: Capabilities;
  /** 按 locationId 分组隔离的目录与条目缓存 */
  cache: Record<string, LocationCache>;
  /** 当前浏览的目录路径 */
  currentPath: string;
  /** 前进/后退历史栈 */
  history: { entries: HistoryEntry[]; index: number };
  /** 当前选中的条目路径集合 */
  selectedPaths: ReadonlySet<string>;
  /** Shift 区间连选起点路径 */
  anchorPath: string | null;
  /** 当前键盘焦点项路径（与 selectedPaths 独立维护） */
  focusedPath: string | null;
  /** 目录树中处于展开状态的目录路径集合 */
  expandedPaths: ReadonlySet<string>;
  /** 当前处于行内重命名编辑态的条目路径 */
  editingPath: string | null;
  /** 当前搜索状态 */
  search: SearchState;
  /** 内部剪贴板状态 */
  clipboard: ClipboardState | null;
  /** 进行中的文件操作字典（键为递增操作 ID） */
  pendingOperations: Record<string, PendingOperation>;
  /** 最近一次发生的全局错误 */
  lastError: FinderError | null;
  /** 当前排序规则 */
  sort: SortDescriptor;
  /** 是否显示隐藏文件 */
  showHidden: boolean;
  /** 是否始终将文件夹排在文件之前 */
  foldersFirst: boolean;
  /** 判断条目是否属于隐藏文件的谓词函数 */
  isHidden: (item: FileItem) => boolean;
}

/** 默认空搜索状态 */
export const EMPTY_SEARCH: SearchState = {
  query: "",
  status: "idle",
  results: null,
};

/** 冻结的空位置缓存占位对象 */
export const EMPTY_CACHE: LocationCache = Object.freeze({
  entries: {},
  directories: {},
});

/** 默认排序规则：按名称升序 */
export const DEFAULT_SORT: SortDescriptor = {
  column: "name",
  direction: "ascending",
};

/** 初始化 `FinderState` 时的可选配置 */
export interface InitialStateOptions {
  /** 挂载位置列表 */
  locations: Location[];
  /** 初始激活的位置 ID（默认取第一个位置） */
  initialLocationId?: string;
  /** 初始打开的目录路径（默认取位置的 `rootPath` 或 `"/"`） */
  initialPath?: string;
  /** 初始排序规则 */
  sort?: SortDescriptor;
  /** 初始是否显示隐藏文件 */
  showHidden?: boolean;
  /** 初始是否文件夹置顶 */
  foldersFirst?: boolean;
  /** 自定义隐藏文件判断函数 */
  isHidden?: (item: FileItem) => boolean;
  /** 自定义 store 实例唯一 ID */
  finderId?: string;
}

let finderCounter = 0;

/** 根据初始配置构造一份干净的 `FinderState` */
export function createInitialState(options: InitialStateOptions): FinderState {
  const location =
    options.locations.find((l) => l.id === options.initialLocationId) ?? options.locations[0];
  const locationId = location?.id ?? "default";
  const path = normalizePath(options.initialPath ?? location?.rootPath ?? "/");
  return {
    finderId: options.finderId ?? `finder-${++finderCounter}`,
    locations: options.locations,
    currentLocationId: locationId,
    capabilities: NO_CAPABILITIES,
    cache: {},
    currentPath: path,
    history: { entries: [{ locationId, path }], index: 0 },
    selectedPaths: new Set(),
    anchorPath: null,
    focusedPath: null,
    expandedPaths: new Set(),
    editingPath: null,
    search: EMPTY_SEARCH,
    clipboard: null,
    pendingOperations: {},
    lastError: null,
    sort: options.sort ?? DEFAULT_SORT,
    showHidden: options.showHidden ?? false,
    foldersFirst: options.foldersFirst ?? true,
    isHidden: options.isHidden ?? ((item) => isHiddenName(item.name)),
  };
}
