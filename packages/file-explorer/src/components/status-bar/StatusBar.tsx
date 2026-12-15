import { GridRegular, TextBulletListLtrRegular } from "@fluentui/react-icons";
import {
  createVisibleItemsSelector,
  selectIsLoading,
  selectSelectionSummary,
} from "@win-explorer/core";
import { WinButton, WinDivider } from "@win-explorer/ui";
import { useMemo } from "react";
import { useFinderStore, useFinderViewMode } from "../../context";
import { formatSelectionSize } from "../content/formatters";

/**
 * 底部状态栏：
 * 左侧显示当前目录项目总数、选中计数与纯文件总大小（严格对齐 Windows 11 中文习惯），
 * 右侧为详细信息/大图标视图切换按钮。
 */
export function StatusBar() {
  const selectVisibleItems = useMemo(() => createVisibleItemsSelector(), []);
  const items = useFinderStore((s) => selectVisibleItems(s, s.currentPath));
  const isLoading = useFinderStore((s) => selectIsLoading(s));
  const canSearch = useFinderStore((s) => s.capabilities.search);
  const searchStatus = useFinderStore((s) => s.search.status);
  const searchQuery = useFinderStore((s) => s.search.query);
  const selectionSummary = useFinderStore(selectSelectionSummary);
  const [viewMode, setViewMode] = useFinderViewMode();
  const isDetails = viewMode === "details";
  const isLargeIcons = viewMode === "large-icons";
  const isSearching = canSearch && searchQuery.trim().length > 0 && searchStatus === "searching";

  const statusText = isSearching
    ? "正在搜索..."
    : isLoading
      ? "正在加载..."
      : `${items.length} 个项目`;

  const selectionLabel =
    selectionSummary.count === 1
      ? "选中 1 个项目"
      : selectionSummary.count > 1
        ? `已选择 ${selectionSummary.count} 个项目`
        : null;
  const selectionSizeText =
    selectionSummary.totalSize !== null ? formatSelectionSize(selectionSummary.totalSize) : null;

  return (
    <footer className="we:flex we:h-(--we-explorer-status-height) we:shrink-0 we:items-center we:justify-between we:gap-2 we:overflow-hidden we:border-t we:border-we-border-divider we:bg-(--we-explorer-status-bg) we:ps-(--we-explorer-status-text-inset) we:pe-(--we-explorer-status-view-button-inset) we:text-[12px] we:text-we-secondary">
      <div className="we:flex we:min-w-0 we:flex-1 we:items-center we:gap-(--we-explorer-status-segment-gap) we:overflow-hidden we:whitespace-nowrap">
        <span className="we:shrink-0">{statusText}</span>
        {selectionLabel && (
          <>
            <WinDivider orientation="vertical" className="we:h-3 we:shrink-0" />
            <span className="we:flex we:min-w-0 we:items-center we:gap-2">
              <span className="we:truncate">{selectionLabel}</span>
              {selectionSizeText && (
                <span className="we:shrink-0 we:tabular-nums">{selectionSizeText}</span>
              )}
            </span>
          </>
        )}
      </div>

      <div className="we:flex we:shrink-0 we:items-center">
        <WinButton
          variant={isDetails ? "selected" : "subtle"}
          size="icon-xs"
          className={
            isDetails
              ? "we:size-(--we-explorer-status-view-button-size) we:border we:border-we-item-selected-border"
              : "we:size-(--we-explorer-status-view-button-size)"
          }
          title="详细信息"
          aria-label="详细信息"
          aria-pressed={isDetails}
          onClick={() => setViewMode("details")}
        >
          <TextBulletListLtrRegular className="we:size-3.5" />
        </WinButton>
        <WinButton
          variant={isLargeIcons ? "selected" : "subtle"}
          size="icon-xs"
          className={
            isLargeIcons
              ? "we:size-(--we-explorer-status-view-button-size) we:border we:border-we-item-selected-border"
              : "we:size-(--we-explorer-status-view-button-size)"
          }
          title="大图标"
          aria-label="大图标"
          aria-pressed={isLargeIcons}
          onClick={() => setViewMode("large-icons")}
        >
          <GridRegular className="we:size-3.5" />
        </WinButton>
      </div>
    </footer>
  );
}
