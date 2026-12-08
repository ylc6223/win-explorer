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
} from "@win-explorer/core";
import { FileIcon, cn } from "@win-explorer/ui";
import { type CSSProperties, useCallback, useMemo, useRef } from "react";
import { useFinderStore, useFinderStoreApi } from "../../context";
import { formatItemModifiedAt, formatItemSize } from "./formatters";

/** 内置列首次点击时的默认排序方向（遵循 Windows 11 资源管理器习惯） */
const DEFAULT_SORT_DIRECTION: Record<SortColumn, SortDirection> = {
  name: "ascending",
  kind: "ascending",
  modifiedAt: "descending",
  size: "descending",
};

const DETAILS_GRID_STYLE: CSSProperties = {
  gridTemplateColumns:
    "var(--we-explorer-details-name-column-width) var(--we-explorer-details-date-column-width) var(--we-explorer-details-type-column-width) var(--we-explorer-details-size-column-width)",
};

const features = tableFeatures({ rowSortingFeature });
const columnHelper = createColumnHelper<typeof features, FileItem>();

const DETAILS_COLUMNS = columnHelper.columns([
  columnHelper.accessor("name", {
    id: "name",
    header: "名称",
    cell: ({ row }) => {
      const item = row.original;
      return (
        <span className="we:flex we:min-w-0 we:items-center we:gap-(--we-explorer-details-icon-text-gap)">
          <FileIcon entry={item} size={16} className="we:shrink-0" />
          <span className="we:truncate we:text-we-primary">{item.name}</span>
        </span>
      );
    },
  }),
  columnHelper.accessor("modifiedAt", {
    id: "modifiedAt",
    header: "修改日期",
    cell: ({ row }) => (
      <span className="we:truncate we:tabular-nums we:text-we-secondary">
        {formatItemModifiedAt(row.original)}
      </span>
    ),
  }),
  columnHelper.accessor("kind", {
    id: "kind",
    header: "类型",
    cell: ({ row }) => (
      <span className="we:truncate we:text-we-secondary">{formatItemType(row.original)}</span>
    ),
  }),
  columnHelper.accessor("size", {
    id: "size",
    header: "大小",
    cell: ({ row }) => (
      <span className="we:block we:w-full we:truncate we:text-right we:tabular-nums we:text-we-secondary">
        {formatItemSize(row.original)}
      </span>
    ),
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
  /** 当前目录已排序与过滤的文件条目 */
  items: FileItem[];
  /** 双击某一行（文件夹或文件）时触发 */
  onActivateItem?: (item: FileItem) => void;
}

/**
 * Windows 11 详细信息视图（基于 @tanstack/react-table v9）。
 * 采用单一滚动容器 + sticky 表头 + 独立行容器结构，为后续 M6 接入虚拟滚动预留扩展点。
 */
export function DetailsView({ items, onActivateItem }: DetailsViewProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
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
    <div
      ref={scrollContainerRef}
      className="we-scroll we:min-h-0 we:flex-1 we:overflow-auto we:text-(length:--we-font-body-compact)"
    >
      <table
        aria-label="文件列表"
        aria-rowcount={rows.length + 1}
        className="we:grid we:w-full we:min-w-max we:border-collapse"
      >
        {/* 吸顶表头：无底横线，仅保留列间竖线，对齐真 Windows 11 细节 */}
        <thead className="we:sticky we:top-0 we:z-10 we:grid we:bg-we-content">
          {table.getHeaderGroups().map((headerGroup) => (
            <tr
              key={headerGroup.id}
              aria-rowindex={1}
              style={DETAILS_GRID_STYLE}
              className="we:grid we:h-(--we-explorer-details-header-height)"
            >
              {headerGroup.headers.map((header) => {
                const colId = header.column.id;
                const isActive = sort.column === colId;
                const isNameColumn = colId === "name";
                const isSizeColumn = colId === "size";
                const ariaSort = isActive ? sort.direction : "none";

                return (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={ariaSort}
                    className="we:flex we:h-full we:min-w-0 we:items-center we:border-e-(length:--we-explorer-details-column-divider-width) we:border-we-border-divider we:p-0 we:font-normal"
                  >
                    <button
                      type="button"
                      onClick={() => handleSortClick(colId)}
                      className={cn(
                        "we-focus-ring we:relative we:flex we:h-full we:w-full we:min-w-0 we:appearance-none we:items-center we:border-0 we:bg-transparent we:text-(length:--we-font-caption) we:font-normal we:text-we-secondary we:transition-colors we:duration-100 we:hover:bg-we-subtle-hover we:active:bg-we-subtle-active",
                        isNameColumn ? "we:ps-8 we:pe-2" : "we:px-2",
                        isSizeColumn ? "we:justify-end" : "we:justify-start"
                      )}
                    >
                      {isActive &&
                        (sort.direction === "ascending" ? (
                          <ChevronUpRegular
                            className="we:pointer-events-none we:absolute we:top-0 we:left-1/2 we:size-2.5 we:-translate-x-1/2 we:text-we-tertiary"
                            aria-hidden="true"
                          />
                        ) : (
                          <ChevronDownRegular
                            className="we:pointer-events-none we:absolute we:top-0 we:left-1/2 we:size-2.5 we:-translate-x-1/2 we:text-we-tertiary"
                            aria-hidden="true"
                          />
                        ))}
                      <span className="we:truncate">
                        {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                      </span>
                    </button>
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>

        {/* 独立行容器（后续 M6 接入 @tanstack/react-virtual 时仅替换此层定位方式） */}
        <tbody className="we:relative we:grid we:pt-1">
          {rows.map((row, index) => {
            const item = row.original;
            return (
              <tr
                key={row.id}
                aria-rowindex={index + 2}
                data-path={item.path}
                onDoubleClick={onActivateItem ? () => onActivateItem(item) : undefined}
                style={DETAILS_GRID_STYLE}
                className="we:grid we:h-(--we-explorer-details-row-height) we:select-none we:items-center we:rounded-we-control we:transition-colors we:duration-100 we:hover:bg-we-subtle-hover"
              >
                {row.getAllCells().map((cell) => {
                  const colId = cell.column.id;
                  const isNameColumn = colId === "name";
                  const cellTitle =
                    colId === "name"
                      ? item.name
                      : colId === "kind"
                        ? formatItemType(item)
                        : undefined;

                  return (
                    <td
                      key={cell.id}
                      title={cellTitle}
                      className={cn(
                        "we:flex we:h-full we:min-w-0 we:items-center we:overflow-hidden",
                        isNameColumn ? "we:ps-8 we:pe-2" : "we:px-2"
                      )}
                    >
                      <table.FlexRender cell={cell} />
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* 空目录时保留顶部表头，按 Windows 11 实测基准在表头下方全宽居中展示提示 */}
      {rows.length === 0 && (
        <div className="we:sticky we:left-0 we:mt-[6px] we:flex we:h-[35px] we:w-full we:items-center we:justify-center">
          <output className="we:text-(length:--we-font-body-compact) we:text-we-secondary">
            此文件夹为空。
          </output>
        </div>
      )}
    </div>
  );
}
