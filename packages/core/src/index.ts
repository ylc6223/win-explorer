/**
 * @win-explorer/core
 * 纯 TypeScript 文件管理核心引擎（基于 Zustand 统一管理状态与目录缓存，无任何 UI 框架耦合）。
 * 核心状态机与内存文件系统参考并精简自 @marimo-team/react-finder（Apache-2.0）。
 */

export const CORE_VERSION = "0.1.0";

// ---- Actions 与快捷键 -----------------------------------------------------
export {
  type ActionContext,
  FINDER_ACTION_NAMES,
  type FinderActionDef,
  type FinderActionName,
  finderActions,
} from "./actions/actions.js";
export { DEFAULT_SHORTCUTS, matchShortcut, type ShortcutMap } from "./keyboard/shortcuts.js";

// ---- Adapters -------------------------------------------------------------
export {
  MemoryAdapter,
  type MemoryAdapterOptions,
  type MemoryPersistence,
} from "./adapters/memory/memoryAdapter.js";
export {
  createLocalStorageAdapter,
  createSessionStorageAdapter,
  createStorageAdapter,
  type StorageAdapterOptions,
  storagePersist,
} from "./adapters/memory/persist.js";
export {
  type SeedTree,
  type VfsSnapshot,
  VirtualFS,
  type VirtualFSOptions,
} from "./adapters/memory/virtualFs.js";
export { createWin11DemoAdapter, WIN11_DEMO_SEED } from "./adapters/memory/win11DemoSeed.js";
export { readOnlyAdapter } from "./adapters/readOnly.js";

// ---- Core 协议与工具 ------------------------------------------------------
export { getCapabilities, NO_CAPABILITIES } from "./core/capabilities.js";
export {
  DEFAULT_CONFIG,
  type FinderConfig,
  type SelectionBehavior,
  type SelectionMode,
} from "./core/config.js";
export { mapWithConcurrency } from "./core/concurrency.js";
export { FinderError, type FinderErrorCode, throwIfAborted, toFinderError } from "./core/errors.js";
export { formatDate, formatFileSize } from "./core/format.js";
export { isHiddenName, splitExtension, uniqueName, validateName } from "./core/naming.js";
export {
  ancestorsOf,
  basename,
  closestIn,
  dirname,
  isAncestor,
  isRoot,
  isSameOrAncestor,
  joinPath,
  normalizePath,
  pathDepth,
  rebasePath,
} from "./core/path.js";
export {
  type Breadcrumb,
  compareItems,
  createVisibleItemsSelector,
  nameOf,
  selectBreadcrumbs,
  selectCanGoBack,
  selectCanGoForward,
  selectCanGoUp,
  selectChildren,
  selectDirectory,
  selectDirectoryError,
  selectHasMore,
  selectIsLoading,
  selectIsPending,
  selectItem,
  selectLocation,
  selectSelectedItems,
  sortItems,
} from "./core/selectors.js";

// ---- Zustand Store --------------------------------------------------------
export {
  createFinderStore,
  type FinderActions,
  type FinderStore,
  type FinderStoreApi,
  type FinderStoreOptions,
  type OperationEvent,
  type OperationResult,
} from "./core/store/createFinderStore.js";
export type {
  ClipboardState,
  DirectoryState,
  DirectoryStatus,
  FinderState,
  HistoryEntry,
  LocationCache,
  OperationType,
  PendingOperation,
  SearchState,
  SearchStatus,
} from "./core/store/state.js";
export type {
  Capabilities,
  CapabilityName,
  CreateFileOptions,
  FileItem,
  FilePermissions,
  FileSystemAdapter,
  ListOptions,
  ListResult,
  Location,
  RequestOptions,
  SearchOptions,
  SortColumn,
  SortDescriptor,
  SortDirection,
  Unsubscribe,
  WatchEvent,
} from "./core/types.js";
