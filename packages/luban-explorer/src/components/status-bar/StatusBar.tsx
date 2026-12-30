import { cn } from "@win-explorer/ui/luban";
import { useMemo } from "react";
import { useFinderStore, useFinderStoreApi, useLubanLayout } from "../../context";
import {
  resolveSelectedItems,
  summarizeSelectedItems,
  useDisplayedItems,
} from "../../hooks/useDisplayedItems";
import { formatSelectionSize } from "../content/formatters";

/**
 * LUBAN 底部状态栏（对齐 Figma `StatusBar / 项目统计`：32px 高、无顶边框、计数右侧带竖分隔线）。
 */
export function StatusBar() {
  const storeApi = useFinderStoreApi();
  const { layoutMode } = useLubanLayout();
  const { items, isTagMode, isSearchingMode, isLoading } = useDisplayedItems();
  const selectedPaths = useFinderStore((s) => s.selectedPaths);
  const cache = useFinderStore((s) => s.cache);

  const selectionSummary = useMemo(() => {
    void selectedPaths;
    void cache;
    const selectedItems = resolveSelectedItems(storeApi.getState(), items);
    return summarizeSelectedItems(selectedItems);
  }, [cache, items, selectedPaths, storeApi]);

  const statusText = isTagMode
    ? isLoading
      ? "正在加载..."
      : `${items.length} 个项目文件`
    : isSearchingMode && isLoading
      ? "正在搜索..."
      : isLoading
        ? "正在加载..."
        : `${items.length} 个项目文件`;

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
