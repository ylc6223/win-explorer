import {
  createVisibleItemsSelector,
  selectIsLoading,
  selectSelectionSummary,
} from "@win-explorer/core";
import { cn } from "@win-explorer/ui/luban";
import { useMemo } from "react";
import { useFinderStore, useLubanView } from "../../context";
import { formatSelectionSize } from "../content/formatters";

/**
 * LUBAN 底部状态栏（对齐 Figma `StatusBar / 项目统计`：32px 高、无顶边框、计数右侧带竖分隔线）。
 */
export function StatusBar() {
  const { layoutMode, activeTagId, tagFilterState } = useLubanView();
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
      className={cn(
        "le-text-body le:flex le:h-[var(--luban-size-32)] le:shrink-0 le:items-center le:gap-4 le:bg-luban-panel le:px-4 le:text-luban-secondary",
        layoutMode === "embedded" &&
          "le:border-0 le:border-t le:border-solid le:border-luban-divider"
      )}
    >
      <span className="le:shrink-0 le:tabular-nums">{statusText}</span>
      <span aria-hidden="true" className="le:h-4 le:w-px le:shrink-0 le:bg-luban-divider" />
      {selectionSummary.count > 0 && (
        <span className="le:flex le:min-w-0 le:items-center le:gap-2 le:truncate">
          <span className="le:tabular-nums">已选择 {selectionSummary.count} 项</span>
          {selectionSizeText && (
            <span className="le:shrink-0 le:tabular-nums le:text-luban-hint">
              {selectionSizeText}
            </span>
          )}
        </span>
      )}
    </footer>
  );
}
