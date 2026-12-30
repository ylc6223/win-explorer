import {
  type FileItem,
  type FinderState,
  createVisibleItemsSelector,
  selectIsLoading,
  selectItem,
  sortItems,
} from "@win-explorer/core";
import { useMemo, useRef } from "react";
import { useExplorerTags, useFinderStore } from "../context";

export type DisplayedItemsMode = "directory" | "search" | "tag";

export interface DisplayedItemsResult {
  /** 当前屏幕上实际显示、已按过滤和排序规则整理好的条目列表 */
  items: FileItem[];
  /** 当前列表来源模式 */
  mode: DisplayedItemsMode;
  isTagMode: boolean;
  isSearchingMode: boolean;
  isSearchError: boolean;
  isLoading: boolean;
}

/**
 * 统一合并“目录 / 搜索 / 标签筛选”三种显示来源。
 * 列表视图、状态栏、预览面板、键盘导航、全选和连选都应从这里读取同一份列表。
 */
export function useDisplayedItems(): DisplayedItemsResult {
  const { activeTagId, tagFilterState } = useExplorerTags();
  const selectVisibleItems = useMemo(() => createVisibleItemsSelector(), []);

  const rawItems = useFinderStore((s) => selectVisibleItems(s, s.currentPath));
  const canSearch = useFinderStore((s) => s.capabilities.search);
  const searchStatus = useFinderStore((s) => s.search.status);
  const searchQuery = useFinderStore((s) => s.search.query);
  const hasSearchResults = useFinderStore((s) => s.search.results !== null);
  const sort = useFinderStore((s) => s.sort);
  const foldersFirst = useFinderStore((s) => s.foldersFirst);
  const storeIsLoading = useFinderStore(selectIsLoading);

  const isTagMode = activeTagId !== null;
  const isSearchingMode = !isTagMode && canSearch && searchQuery.trim().length > 0;
  const isSearchError = isSearchingMode && searchStatus === "error";

  // 搜索出错时沿用上一次有效结果，避免列表突然闪烁成空白
  const lastValidItemsRef = useRef<FileItem[]>(rawItems);
  if (!isSearchingMode || searchStatus === "done") {
    lastValidItemsRef.current = rawItems;
  }

  const items = useMemo(() => {
    if (isTagMode) {
      return sortItems(tagFilterState.items, sort, foldersFirst);
    }
    return isSearchError ? lastValidItemsRef.current : rawItems;
  }, [foldersFirst, isSearchError, isTagMode, rawItems, sort, tagFilterState.items]);

  const mode: DisplayedItemsMode = isTagMode ? "tag" : isSearchingMode ? "search" : "directory";
  const isLoading = isTagMode
    ? tagFilterState.status === "loading"
    : isSearchingMode
      ? searchStatus === "searching" && !hasSearchResults
      : storeIsLoading;

  return {
    items,
    mode,
    isTagMode,
    isSearchingMode,
    isSearchError,
    isLoading,
  };
}

function resolveSelectedItemsFromEntries(
  selectedPaths: ReadonlySet<string>,
  displayedItems: readonly FileItem[],
  entries?: Readonly<Record<string, FileItem>>
): FileItem[] {
  if (selectedPaths.size === 0) return [];
  const displayedByPath = new Map<string, FileItem>();
  for (const item of displayedItems) {
    displayedByPath.set(item.path, item);
  }
  const result: FileItem[] = [];
  for (const path of selectedPaths) {
    const item = displayedByPath.get(path) ?? entries?.[path];
    if (item) result.push(item);
  }
  return result;
}

/**
 * 解析当前选中路径对应的完整条目列表：
 * 优先从当前显示的列表（含扩展筛选结果）中查找，找不到再回退到 store 目录缓存（兼容分栏视图展开的子列）。
 */
export function resolveSelectedItems(
  state: FinderState,
  displayedItems: readonly FileItem[]
): FileItem[] {
  if (state.selectedPaths.size === 0) return [];
  const displayedByPath = new Map<string, FileItem>();
  for (const item of displayedItems) {
    displayedByPath.set(item.path, item);
  }
  const result: FileItem[] = [];
  for (const path of state.selectedPaths) {
    const item = displayedByPath.get(path) ?? selectItem(state, path);
    if (item) result.push(item);
  }
  return result;
}

/**
 * 统一读取当前选中的完整条目列表：
 * 优先按当前屏幕实际显示的列表（兼容目录、搜索与标签筛选）解析，
 * 找不到时回退到当前位置的目录缓存（兼容分栏视图展开的子列）。
 */
export function useSelectedItems(): FileItem[] {
  const { items: displayedItems } = useDisplayedItems();
  const selectedPaths = useFinderStore((s) => s.selectedPaths);
  const entries = useFinderStore((s) => s.cache[s.currentLocationId]?.entries);

  return useMemo(
    () => resolveSelectedItemsFromEntries(selectedPaths, displayedItems, entries),
    [displayedItems, entries, selectedPaths]
  );
}

export interface DisplayedSelectionSummary {
  count: number;
  allFiles: boolean;
  totalSize: number | null;
}

/**
 * 统计选中条目数量与总大小（与 core 的 selectSelectionSummary 规则一致：包含目录时不计算总大小）。
 */
export function summarizeSelectedItems(items: readonly FileItem[]): DisplayedSelectionSummary {
  if (items.length === 0) {
    return { count: 0, allFiles: false, totalSize: null };
  }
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
  return {
    count: items.length,
    allFiles,
    totalSize: allFiles && hasAllSizes ? totalSize : null,
  };
}
