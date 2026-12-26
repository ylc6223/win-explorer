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
import { type CSSProperties, type MouseEvent, memo, useCallback, useMemo } from "react";
import { useFinderStore, useFinderStoreApi } from "../../context";
import { useExplorerActiveSelector } from "../../hooks/useExplorerActive";
import { formatItemModifiedAt, formatItemSize } from "./formatters";
import { getLubanItemSelectionClassName, handleItemSelectionClick } from "./selectionHelpers";

/** 内置列首次点击时的默认排序方向 */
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
  columnHelper.accessor("name", {
    id: "name",
    header: "名称",
  }),
  columnHelper.accessor("modifiedAt", {
    id: "modifiedAt",
    header: "修改日期",
  }),
  columnHelper.accessor("kind", {
    id: "kind",
    header: "类型",
  }),
  columnHelper.accessor("size", {
    id: "size",
    header: "大小",
  }),
]);

function isSortColumn(id: string): id is SortColumn {
  return id === "name" || id === "modifiedAt" || id === "kind" || id === "size";
}

/** 计算点击某一列头后的下一排序状态 */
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
  /** 当前已排序与过滤的文件条目 */
  items: FileItem[];
  /** 实例是否处于激活焦点状态 */
  isActive?: boolean;
  /** 是否显示键盘焦点环 */
  showFocusRing?: boolean;
  /** 点击列表行或空白后将焦点交回主内容区 */
  onFocusContent?: () => void;
  /** 双击某一行时触发 */
  onActivateItem?: (item: FileItem) => void;
  /** 空列表时的提示文案 */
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
}

const DetailsRow = memo(function DetailsRow({
  item,
  rowIndex,
  isStriped,
  isActive,
  showFocusRing,
  onFocusContent,
  onActivateItem,
}: DetailsRowProps) {
  const storeApi = useFinderStoreApi();
  const selected = useFinderStore((s) => s.selectedPaths.has(item.path));
  const focused = useFinderStore((s) => s.focusedPath === item.path);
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
        handleItemSelectionClick(storeApi, item.path, event);
        onFocusContent?.();
      }}
      onDoubleClick={onActivateItem ? () => onActivateItem(item) : undefined}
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
        isCut && "le:opacity-50"
      )}
    >
      <td
        title={item.name}
        className="le:flex le:h-full le:min-w-0 le:items-center le:gap-2 le:overflow-hidden le:px-3"
      >
        <FileIcon entry={item} size={16} className="le:shrink-0" />
        <span
          data-slot="item-name-label"
          className="le-text-body le:truncate le:text-luban-primary"
        >
          {item.name}
        </span>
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
 * LUBAN 详细信息视图（基于 @tanstack/react-table v9）：
 * 支持吸顶表头、斑马纹行背景、点击表头切换升序/降序及箭头指示，与其他视图共享排序与选中状态。
 */
export function DetailsView({
  items,
  isActive = true,
  showFocusRing = false,
  onFocusContent,
  onActivateItem,
  emptyText = "此文件夹为空",
}: DetailsViewProps) {
  const storeApi = useFinderStoreApi();
  const sort = useFinderStore((s) => s.sort);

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
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("tr[data-path]") || target.closest("thead")) return;
      storeApi.getState().clearSelection();
      onFocusContent?.();
    },
    [onFocusContent, storeApi]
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
    // biome-ignore lint/a11y/useKeyWithClickEvents: 滚动区点击空白清空选区，键盘交互由外层容器统一管理
    <div
      data-slot="details-view"
      onClick={handleContainerClick}
      className="le-scroll le:min-h-0 le:flex-1 le:overflow-auto le:outline-none"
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
            />
          ))}
        </tbody>
      </table>

      {rows.length === 0 && (
        <div className="le:flex le:h-[120px] le:w-full le:items-center le:justify-center le:px-4">
          <output className="le-text-body le:text-luban-hint">{emptyText}</output>
        </div>
      )}
    </div>
  );
}
