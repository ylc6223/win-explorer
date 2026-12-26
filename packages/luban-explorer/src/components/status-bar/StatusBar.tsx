import {
  createVisibleItemsSelector,
  selectIsLoading,
  selectSelectionSummary,
} from "@win-explorer/core";
import { useMemo } from "react";
import { useFinderStore, useLubanView } from "../../context";
import { formatSelectionSize } from "../content/formatters";

/**
 * LUBAN 底部状态栏：显示当前项目总数、加载/搜索提示及已选中计数与总大小。
 */
export function StatusBar() {
  const { activeTagId, tagFilterState } = useLubanView();
  const selectVisibleItems = useMemo(() => createVisibleItemsSelector(), []);
  const dirItems = useFinderStore((s) => selectVisibleItems(s, s.currentPath));
  const isLoading = useFinderStore((s) => selectIsLoading(s));
  const canSearch = useFinderStore((s) => s.capabilities.search);
  const searchStatus = useFinderStore((s) => s.search.status);
  const searchQuery = useFinderStore((s) => s.search.query);
  const selectionSummary = useFinderStore(selectSelectionSummary);

  const isTagMode = activeTagId !== null;
  const isSearching =
    !isTagMode && canSearch && searchQuery.trim().length > 0 && searchStatus === "searching";
  const count = isTagMode ? tagFilterState.items.length : dirItems.length;

  const statusText = isTagMode
    ? tagFilterState.status === "loading"
      ? "正在加载..."
      : `${count} 个项目文件`
    : isSearching
      ? "正在搜索..."
      : isLoading
        ? "正在加载..."
        : `${count} 个项目文件`;

  const selectionSizeText =
    selectionSummary.totalSize !== null ? formatSelectionSize(selectionSummary.totalSize) : null;

  return (
    <footer
      data-slot="status-bar"
      className="le-text-body le:flex le:h-[var(--luban-size-32)] le:shrink-0 le:items-center le:gap-3 le:border-t le:border-luban-divider le:bg-luban-panel le:px-3 le:text-luban-secondary"
    >
      <span className="le:shrink-0 le:tabular-nums">{statusText}</span>
      {selectionSummary.count > 0 && (
        <>
          <span aria-hidden="true" className="le:h-3 le:w-px le:shrink-0 le:bg-luban-divider" />
          <span className="le:flex le:min-w-0 le:items-center le:gap-2 le:truncate">
            <span className="le:tabular-nums">已选择 {selectionSummary.count} 项</span>
            {selectionSizeText && (
              <span className="le:shrink-0 le:tabular-nums le:text-luban-hint">
                {selectionSizeText}
              </span>
            )}
          </span>
        </>
      )}
    </footer>
  );
}
