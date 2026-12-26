import { ChevronDownRegular, ChevronUpRegular } from "@fluentui/react-icons";
import {
  type SortingState,
  createColumnHelper,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import {
  type FileItem,
  type SortColumn,
  type SortDescriptor,
  type SortDirection,
  formatItemType,
  selectIsCut,
} from "@win-explorer/core";
import { FileIcon, cn } from "@win-explorer/ui/luban";
import { type CSSProperties, type MouseEvent, memo, useCallback, useMemo, useRef } from "react";
import { useFinderStore, useFinderStoreApi } from "../../context";
import { useExplorerCommands } from "../../context/ExplorerOperationsContext";
import { useExplorerActiveSelector } from "../../hooks/useExplorerActive";
import { useMarqueeSelection } from "../../hooks/useMarqueeSelection";
import { useSlowRenameClick } from "../../hooks/useSlowRenameClick";
import { InlineRenameInput } from "./InlineRenameInput";
import { MarqueeOverlay } from "./MarqueeOverlay";
import { formatItemModifiedAt, formatItemSize } from "./formatters";
import { getLubanItemSelectionClassName, handleItemSelectionClick } from "./selectionHelpers";

const DEFAULT_SORT_DIRECTION: Record<SortColumn, SortDirection> = {
  name: "ascending",
  kind: "ascending",
  modifiedAt: "descending",
  size: "descending",
};

const DETAILS_GRID_STYLE: CSSProperties = {
  gridTemplateColumns: "minmax(220px, 2fr) 156px 128px 96px",
};

const features = tableFeatures({ rowSortingFeature });
const columnHelper = createColumnHelper<typeof features, FileItem>();

const DETAILS_COLUMNS = columnHelper.columns([
  columnHelper.accessor("name", { id: "name", header: "名称" }),
  columnHelper.accessor("modifiedAt", { id: "modifiedAt", header: "修改日期" }),
  columnHelper.accessor("kind", { id: "kind", header: "类型" }),
  columnHelper.accessor("size", { id: "size", header: "大小" }),
]);

function isSortColumn(id: string): id is SortColumn {
  return id === "name" || id === "modifiedAt" || id === "kind" || id === "size";
}

export function getNextSortDescriptor(current: SortDescriptor, column: SortColumn): SortDescriptor {
  if (current.column === column) {
    return {
      column,
      direction: current.direction === "ascending" ? "descending" : "ascending",
    };
  }
  return {
    column,
    direction: DEFAULT_SORT_DIRECTION[column],
  };
}

export interface DetailsViewProps {
  items: FileItem[];
  isActive?: boolean;
  showFocusRing?: boolean;
  onFocusContent?: () => void;
  onActivateItem?: (item: FileItem) => void;
  emptyText?: string;
}

interface DetailsRowProps {
  item: FileItem;
  rowIndex: number;
  isStriped: boolean;
  isActive: boolean;
  showFocusRing: boolean;
  onFocusContent?: () => void;
  onActivateItem?: (item: FileItem) => void;
  scheduleRename: (path: string) => void;
  cancelPendingRename: () => void;
}

const DetailsRow = memo(function DetailsRow({
  item,
  rowIndex,
  isStriped,
  isActive,
  showFocusRing,
  onFocusContent,
  onActivateItem,
  scheduleRename,
  cancelPendingRename,
}: DetailsRowProps) {
  const storeApi = useFinderStoreApi();
  const selected = useFinderStore((s) => s.selectedPaths.has(item.path));
  const focused = useFinderStore((s) => s.focusedPath === item.path);
  const isEditing = useFinderStore((s) => s.editingPath === item.path);
  const isCut = useFinderStore((s) => selectIsCut(s, item.path));
  const effectiveActive = useExplorerActiveSelector(
    (snapshot) => (selected || focused ? snapshot.isActive : true),
    isActive
  );
  const effectiveFocusRing = useExplorerActiveSelector(
    (snapshot) => (focused ? snapshot.isKeyboardFocus : false),
    showFocusRing
  );

  const itemType = formatItemType(item);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: 列表行点击用于选择，键盘交互由外层容器统一管理
    <tr
      aria-rowindex={rowIndex}
      aria-selected={selected}
      data-path={item.path}
      data-selected={selected ? "true" : "false"}
      data-focused={focused ? "true" : "false"}
      data-cut={isCut ? "true" : "false"}
      data-striped={isStriped ? "true" : "false"}
      onClick={(event) => {
        event.stopPropagation();
        const currentSelected = storeApi.getState().selectedPaths;
        const wasSoleSelected =
          !event.ctrlKey &&
          !event.metaKey &&
          !event.shiftKey &&
          currentSelected.size === 1 &&
          currentSelected.has(item.path);
        handleItemSelectionClick(storeApi, item.path, event);
        onFocusContent?.();
        if (wasSoleSelected && !isEditing && event.detail === 1) {
          const target = event.target as HTMLElement | null;
          if (target?.closest('[data-slot="item-name-label"]')) {
            scheduleRename(item.path);
            return;
          }
        }
        cancelPendingRename();
      }}
      onDoubleClick={
        onActivateItem
          ? () => {
              cancelPendingRename();
              if (!isEditing) onActivateItem(item);
            }
          : undefined
      }
      style={DETAILS_GRID_STYLE}
      className={cn(
        "le:grid le:h-[34px] le:w-full le:cursor-pointer le:items-center le:rounded-luban-6 le:border le:border-transparent le:select-none le:transition-colors le:duration-100",
        isStriped && !selected && "le:bg-luban-panel/60",
        getLubanItemSelectionClassName({
          selected,
          focused,
          isActive: effectiveActive,
          showFocusRing: effectiveFocusRing,
        }),
        isCut && !isEditing && "le:opacity-50",
        isEditing && "le:relative le:z-20"
      )}
    >
      <td
        title={isEditing ? undefined : item.name}
        className={cn(
          "le:flex le:h-full le:min-w-0 le:items-center le:gap-2 le:px-3",
          isEditing ? "le:overflow-visible" : "le:overflow-hidden"
        )}
      >
        <FileIcon entry={item} size={16} className="le:shrink-0" />
        {isEditing ? (
          <InlineRenameInput item={item} align="left" onFinish={onFocusContent} />
        ) : (
          <span
            data-slot="item-name-label"
            className="le-text-body le:truncate le:text-luban-primary"
          >
            {item.name}
          </span>
        )}
      </td>
      <td className="le:flex le:h-full le:min-w-0 le:items-center le:overflow-hidden le:px-3">
        <span className="le-text-body le:truncate le:tabular-nums le:text-luban-secondary">
          {formatItemModifiedAt(item)}
        </span>
      </td>
      <td
        title={itemType}
        className="le:flex le:h-full le:min-w-0 le:items-center le:overflow-hidden le:px-3"
      >
        <span className="le-text-body le:truncate le:text-luban-secondary">{itemType}</span>
      </td>
      <td className="le:flex le:h-full le:min-w-0 le:items-center le:justify-end le:overflow-hidden le:px-3">
        <span className="le-text-body le:truncate le:text-right le:tabular-nums le:text-luban-secondary">
          {formatItemSize(item)}
        </span>
      </td>
    </tr>
  );
});

/**
 * LUBAN 详细信息视图（基于 @tanstack/react-table v9），支持排序、斑马纹、框选与原地重命名。
 */
export function DetailsView({
  items,
  isActive = true,
  showFocusRing = false,
  onFocusContent,
  onActivateItem,
  emptyText = "此文件夹为空",
}: DetailsViewProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const storeApi = useFinderStoreApi();
  const sort = useFinderStore((s) => s.sort);
  const { commands } = useExplorerCommands();

  const { scheduleRename, cancelPendingRename } = useSlowRenameClick((path) => {
    const state = storeApi.getState();
    if (state.selectedPaths.size === 1 && state.selectedPaths.has(path) && !state.editingPath) {
      commands.rename.run({ targetPath: path });
    }
  });

  const {
    marqueeStore,
    onPointerDown: handleMarqueePointerDown,
    consumeJustDragged,
  } = useMarqueeSelection({
    containerRef: scrollContainerRef,
    storeApi,
    itemSelector: "tr[data-path]",
    topInsetSelector: "thead",
    onFocusContent,
  });

  const sorting = useMemo<SortingState>(
    () => [{ id: sort.column, desc: sort.direction === "descending" }],
    [sort.column, sort.direction]
  );

  const handleSortClick = useCallback(
    (columnId: string) => {
      if (!isSortColumn(columnId)) return;
      const next = getNextSortDescriptor(storeApi.getState().sort, columnId);
      storeApi.getState().setSort(next);
    },
    [storeApi]
  );

  const handleContainerClick = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (consumeJustDragged()) return;
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("tr[data-path]") || target.closest("thead")) return;
      cancelPendingRename();
      storeApi.getState().clearSelection();
      onFocusContent?.();
    },
    [cancelPendingRename, consumeJustDragged, onFocusContent, storeApi]
  );

  const table = useTable({
    features,
    columns: DETAILS_COLUMNS,
    data: items,
    getRowId: (row) => row.path,
    manualSorting: true,
    state: { sorting },
  });

  const rows = table.getRowModel().rows;

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: 滚动区点击空白清空选区与框选，键盘交互由外层容器统一管理
    <div
      ref={scrollContainerRef}
      data-slot="details-view"
      onPointerDown={handleMarqueePointerDown}
      onClick={handleContainerClick}
      className="le-scroll le:relative le:min-h-0 le:flex-1 le:overflow-auto le:outline-none"
    >
      <table
        aria-label="文件列表"
        aria-rowcount={rows.length + 1}
        className="le:grid le:w-full le:min-w-[600px] le:border-collapse"
      >
        <thead className="le:sticky le:top-0 le:z-20 le:grid le:border-b le:border-luban-divider le:bg-luban-content le:px-2">
          {table.getHeaderGroups().map((headerGroup) => (
            <tr
              key={headerGroup.id}
              aria-rowindex={1}
              style={DETAILS_GRID_STYLE}
              className="le:grid le:h-[34px] le:w-full"
            >
              {headerGroup.headers.map((header) => {
                const colId = header.column.id;
                const isActiveSort = sort.column === colId;
                const isSizeColumn = colId === "size";
                const ariaSort = isActiveSort ? sort.direction : "none";

                return (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={ariaSort}
                    className="le:flex le:h-full le:min-w-0 le:items-center le:p-0 le:font-normal"
                  >
                    <button
                      type="button"
                      onClick={() => handleSortClick(colId)}
                      className={cn(
                        "le-focus-ring le-text-current le:flex le:h-full le:w-full le:min-w-0 le:cursor-pointer le:items-center le:gap-1 le:border-0 le:bg-transparent le:px-3 le:text-luban-secondary le:transition-colors le:duration-100 le:hover:bg-luban-hover le:hover:text-luban-primary",
                        isSizeColumn ? "le:justify-end" : "le:justify-start"
                      )}
                    >
                      <span className="le:truncate">
                        {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                      </span>
                      {isActiveSort &&
                        (sort.direction === "ascending" ? (
                          <ChevronUpRegular className="le:size-3 le:shrink-0" aria-hidden="true" />
                        ) : (
                          <ChevronDownRegular
                            className="le:size-3 le:shrink-0"
                            aria-hidden="true"
                          />
                        ))}
                    </button>
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>

        <tbody className="le:grid le:gap-0.5 le:px-2 le:py-1.5">
          {rows.map((row, index) => (
            <DetailsRow
              key={row.id}
              item={row.original}
              rowIndex={index + 2}
              isStriped={index % 2 === 1}
              isActive={isActive}
              showFocusRing={showFocusRing}
              onFocusContent={onFocusContent}
              onActivateItem={onActivateItem}
              scheduleRename={scheduleRename}
              cancelPendingRename={cancelPendingRename}
            />
          ))}
        </tbody>
      </table>

      {rows.length === 0 && (
        <div className="le:flex le:h-[120px] le:w-full le:items-center le:justify-center le:px-4">
          <output className="le-text-body le:text-luban-hint">{emptyText}</output>
        </div>
      )}

      <MarqueeOverlay store={marqueeStore} />
    </div>
  );
}
