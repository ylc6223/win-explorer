/**
 * @win-explorer/core
 * 纯 TypeScript 文件管理核心引擎（基于 Zustand 统一管理状态与目录缓存，无任何 UI 框架耦合）。
 * 核心状态机参考并精简自 @marimo-team/react-finder（Apache-2.0）。
 * 内存适配器请从 `@win-explorer/core/memory` 子路径按需导入。
 */

export const CORE_VERSION = "0.0.1";

// ---- Actions 与快捷键 -----------------------------------------------------
export {
  type ActionContext,
  actionTargets,
  FINDER_ACTION_NAMES,
  type FinderActionDef,
  type FinderActionName,
  finderActions,
} from "./actions/actions.js";
export {
  DEFAULT_SHORTCUTS,
  matchShortcut,
  mergeShortcuts,
  type KeyboardEventLike,
  type ShortcutMap,
} from "./keyboard/shortcuts.js";

// ---- Adapter 包装器 -------------------------------------------------------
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
export { formatItemType } from "./core/fileType.js";
export { formatDate, formatFileSize } from "./core/format.js";
export {
  isHiddenName,
  type NameErrorCode,
  type NameRuleOptions,
  type NameRules,
  normalizeName,
  splitExtension,
  uniqueName,
  validateName,
} from "./core/naming.js";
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
  selectChildNames,
  selectCanGoBack,
  selectCanGoForward,
  selectCanGoUp,
  selectChildren,
  selectDirectory,
  selectDirectoryError,
  selectHasMore,
  selectIsCut,
  selectIsLoading,
  selectIsPending,
  selectItem,
  selectLocation,
  selectSelectedItems,
  selectSelectionSummary,
  type SelectionSummary,
  sortItems,
} from "./core/selectors.js";

// ---- Zustand Store --------------------------------------------------------
export {
  createFinderStore,
  type FinderActions,
  type FinderErrorContext,
  type FinderOperation,
  type FinderStore,
  type FinderStoreApi,
  type FinderStoreOptions,
  type OperationEvent,
  type OperationResult,
} from "./core/store/createFinderStore.js";
export {
  type ConflictResolution,
  previewTransferConflicts,
  type TransferOptions,
} from "./core/store/operations.js";
export type {
  ClearSelectionOptions,
  SelectionActions,
  SelectRangeOptions,
  SetSelectionOptions,
} from "./core/store/selection.js";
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
