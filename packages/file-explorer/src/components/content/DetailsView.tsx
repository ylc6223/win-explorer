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
import { FileIcon, WinCheckbox, cn } from "@win-explorer/ui";
import { type CSSProperties, type MouseEvent, memo, useCallback, useMemo, useRef } from "react";
import { useFinderStore, useFinderStoreApi } from "../../context";
import { useExplorerCommands } from "../../context/ExplorerOperationsContext";
import { useExplorerActiveSelector } from "../../hooks/useExplorerActive";
import { useMarqueeSelection } from "../../hooks/useMarqueeSelection";
import { useSlowRenameClick } from "../../hooks/useSlowRenameClick";
import { InlineRenameInput } from "./InlineRenameInput";
import { MarqueeOverlay } from "./MarqueeOverlay";
import { formatItemModifiedAt, formatItemSize } from "./formatters";
import { getItemSelectionClassName, handleItemSelectionClick } from "./selectionHelpers";

/** 内置列首次点击时的默认排序方向（遵循 Windows 11 资源管理器习惯） */
const DEFAULT_SORT_DIRECTION: Record<SortColumn, SortDirection> = {
  name: "ascending",
  kind: "ascending",
  modifiedAt: "descending",
  size: "descending",
};

const DETAILS_HEADER_GRID_STYLE: CSSProperties = {
  gridTemplateColumns:
    "var(--we-explorer-details-name-column-width) var(--we-explorer-details-date-column-width) var(--we-explorer-details-type-column-width) var(--we-explorer-details-size-column-width)",
};

const DETAILS_ROW_GRID_STYLE: CSSProperties = {
  gridTemplateColumns:
    "calc(var(--we-explorer-details-name-column-width) - var(--we-explorer-details-row-inset-start)) var(--we-explorer-details-date-column-width) var(--we-explorer-details-type-column-width) var(--we-explorer-details-size-column-width)",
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
  /** 当前资源管理器实例是否处于激活焦点状态 */
  isActive?: boolean;
  /** 是否显示 1px 键盘焦点黑框 */
  showFocusRing?: boolean;
  /** 点击列表行或空白区时将焦点移回主内容区容器 */
  onFocusContent?: () => void;
  /** 双击某一行（文件夹或文件）时触发 */
  onActivateItem?: (item: FileItem) => void;
  /** 空列表时的提示文案（默认“此文件夹为空。”） */
  emptyText?: string;
}

type SelectAllState = "none" | "partial" | "all";

interface DetailsSelectAllCheckboxProps {
  items: FileItem[];
}

/**
 * 表头全选复选框：独立订阅聚合状态（none / partial / all），
 * 框选连续增减选中项时不会在 1→2→3... 之间反复触发重渲染。
 */
const DetailsSelectAllCheckbox = memo(function DetailsSelectAllCheckbox({
  items,
}: DetailsSelectAllCheckboxProps) {
  const storeApi = useFinderStoreApi();
  const selectAllState = useFinderStore((s): SelectAllState => {
    if (items.length === 0 || s.selectedPaths.size === 0) return "none";
    let count = 0;
    for (const item of items) {
      if (s.selectedPaths.has(item.path)) count++;
    }
    if (count === 0) return "none";
    return count === items.length ? "all" : "partial";
  });

  const handleToggleSelectAll = useCallback(() => {
    const store = storeApi.getState();
    if (selectAllState === "all") {
      store.clearSelection();
    } else {
      store.selectAll();
    }
  }, [selectAllState, storeApi]);

  if (items.length === 0) return null;

  return (
    <div
      className={cn(
        "we:absolute we:top-1/2 we:left-[17px] we:z-10 we:flex we:-translate-y-1/2 we:items-center we:transition-opacity we:duration-100",
        selectAllState !== "none"
          ? "we:opacity-100"
          : "we:opacity-0 we:group-hover/header:opacity-100 we:focus-within:opacity-100"
      )}
    >
      <WinCheckbox
        size="sm"
        checked={
          selectAllState === "all" ? true : selectAllState === "partial" ? "indeterminate" : false
        }
        aria-label="全选"
        onClick={(event) => event.stopPropagation()}
        onCheckedChange={handleToggleSelectAll}
      />
    </div>
  );
});

interface DetailsRowProps {
  item: FileItem;
  rowIndex: number;
  isActive: boolean;
  showFocusRing: boolean;
  onFocusContent: () => void;
  onActivateItem?: (item: FileItem) => void;
  scheduleRename: (path: string) => void;
  cancelPendingRename: () => void;
}

/**
 * 详细信息视图单行：通过细粒度布尔 selector 各自订阅选中/焦点/重命名/剪切状态，
 * 框选或单选变化时只重渲染状态实际发生改变的行，避免整表重渲染。
 */
const DetailsRow = memo(function DetailsRow({
  item,
  rowIndex,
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
  const isCut = useFinderStore(
    (s) =>
      s.clipboard?.mode === "cut" &&
      s.clipboard.locationId === s.currentLocationId &&
      s.clipboard.paths.includes(item.path)
  );
  // 仅在当前行被选中或聚焦时才关心实例活跃态/键盘焦点框，避免点击获焦时牵动全部未选中行重渲染
  const effectiveActive = useExplorerActiveSelector(
    (snapshot) => (selected || focused ? snapshot.isActive : true),
    isActive
  );
  const effectiveFocusRing = useExplorerActiveSelector(
    (snapshot) => (focused ? snapshot.isKeyboardFocus : false),
    showFocusRing
  );

  const itemTypeLabel = formatItemType(item);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: 列表行点击用于选择，键盘导航由外层 ExplorerContent 统一管理。
    <tr
      aria-rowindex={rowIndex}
      aria-selected={selected}
      data-path={item.path}
      data-selected={selected ? "true" : "false"}
      data-focused={focused ? "true" : "false"}
      data-cut={isCut ? "true" : "false"}
      onClick={(event) => {
        const currentSelected = storeApi.getState().selectedPaths;
        const wasSoleSelected =
          !event.ctrlKey &&
          !event.metaKey &&
          !event.shiftKey &&
          currentSelected.size === 1 &&
          currentSelected.has(item.path);
        handleItemSelectionClick(storeApi, item.path, event);
        onFocusContent();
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
      style={DETAILS_ROW_GRID_STYLE}
      className={cn(
        // 暂停行悬停颜色过渡：滚动时指针经过每一行会连续触发样式重算导致掉帧，且原生 Win11 列表悬停为瞬时切换
        // "we:transition-colors we:duration-75",
        "we:group we:relative we:ms-(--we-explorer-details-row-inset-start) we:grid we:h-(--we-explorer-details-row-height) we:w-fit we:select-none we:items-center we:rounded-we-control we:border we:border-transparent",
        getItemSelectionClassName({
          selected,
          focused,
          isActive: effectiveActive,
          showFocusRing: effectiveFocusRing,
        }),
        isEditing && "we:z-20"
      )}
    >
      <td
        title={isEditing ? undefined : item.name}
        className={cn(
          "we:relative we:flex we:h-full we:min-w-0 we:items-center we:ps-[21px] we:pe-2",
          isEditing ? "we:overflow-visible" : "we:overflow-hidden"
        )}
      >
        <div
          className={cn(
            // 暂停复选框透明度过渡：避免滚动期间指针扫过各行持续触发样式重算
            // "we:transition-opacity we:duration-75",
            "we:absolute we:top-1/2 we:left-[2px] we:z-10 we:flex we:-translate-y-1/2 we:items-center",
            selected
              ? "we:opacity-100"
              : "we:opacity-0 we:group-hover:opacity-100 we:focus-within:opacity-100"
          )}
        >
          <WinCheckbox
            size="sm"
            checked={selected}
            aria-label={`选择 ${item.name}`}
            onClick={(event) => event.stopPropagation()}
            onDoubleClick={(event) => event.stopPropagation()}
            onCheckedChange={() => {
              cancelPendingRename();
              storeApi.getState().toggleSelection(item.path);
            }}
          />
        </div>
        <span
          className={cn(
            "we:flex we:min-w-0 we:flex-1 we:items-center we:gap-(--we-explorer-details-icon-text-gap)",
            isCut && "we:opacity-50"
          )}
        >
          <FileIcon entry={item} size={16} className="we:shrink-0" />
          {isEditing ? (
            <InlineRenameInput item={item} align="left" onFinish={onFocusContent} />
          ) : (
            <span data-slot="item-name-label" className="we:truncate we:text-we-primary">
              {item.name}
            </span>
          )}
        </span>
      </td>

      <td className="we:relative we:flex we:h-full we:min-w-0 we:items-center we:overflow-hidden we:px-2">
        <span className="we:truncate we:tabular-nums we:text-we-secondary">
          {formatItemModifiedAt(item)}
        </span>
      </td>

      <td
        title={itemTypeLabel}
        className="we:relative we:flex we:h-full we:min-w-0 we:items-center we:overflow-hidden we:px-2"
      >
        <span className="we:truncate we:text-we-secondary">{itemTypeLabel}</span>
      </td>

      <td className="we:relative we:flex we:h-full we:min-w-0 we:items-center we:overflow-hidden we:px-2">
        <span className="we:block we:w-full we:truncate we:text-right we:tabular-nums we:text-we-secondary">
          {formatItemSize(item)}
        </span>
      </td>
    </tr>
  );
});

/**
 * Windows 11 详细信息视图（基于 @tanstack/react-table v9）。
 * 采用单一滚动容器 + sticky 表头 + 四列合计宽度数据行结构，
 * 右侧与底部留出空白区用于取消选择及拖拽框选，同时为后续 M6 接入虚拟滚动预留扩展点。
 */
export function DetailsView({
  items,
  isActive = true,
  showFocusRing = false,
  onFocusContent,
  onActivateItem,
  emptyText = "此文件夹为空。",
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

  const sorting = useMemo<SortingState>(
    () => [{ id: sort.column, desc: sort.direction === "descending" }],
    [sort.column, sort.direction]
  );

  const focusListContainer = useCallback(() => {
    if (onFocusContent) {
      onFocusContent();
      return;
    }
    scrollContainerRef.current?.focus({ preventScroll: true });
  }, [onFocusContent]);

  const {
    marqueeStore,
    onPointerDown: handleMarqueePointerDown,
    consumeJustDragged,
  } = useMarqueeSelection({
    containerRef: scrollContainerRef,
    storeApi,
    itemSelector: "tr[data-path]",
    topInsetSelector: "thead",
    onFocusContent: focusListContainer,
  });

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
      storeApi.getState().clearSelection();
      focusListContainer();
    },
    [consumeJustDragged, storeApi, focusListContainer]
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
    // biome-ignore lint/a11y/useKeyWithClickEvents: 列表滚动区承接空白点击清空与框选，键盘事件由外层 ExplorerContent 统一处理。
    <div
      ref={scrollContainerRef}
      data-slot="details-viewport"
      onPointerDown={handleMarqueePointerDown}
      onClick={handleContainerClick}
      className="we-scroll we:relative we:min-h-0 we:flex-1 we:overflow-auto we:text-(length:--we-font-body-compact) we:outline-none"
    >
      <table
        aria-label="文件列表"
        aria-rowcount={rows.length + 1}
        className="we:grid we:w-full we:min-w-max we:border-collapse"
      >
        {/* 吸顶表头：无底横线，列宽收束为四列合计宽度，层级高于蓝框避免框选覆盖表头 */}
        <thead className="we:group/header we:sticky we:top-0 we:z-30 we:grid we:bg-we-content">
          {table.getHeaderGroups().map((headerGroup) => (
            <tr
              key={headerGroup.id}
              aria-rowindex={1}
              style={DETAILS_HEADER_GRID_STYLE}
              className="we:grid we:h-(--we-explorer-details-header-height) we:w-fit"
            >
              {headerGroup.headers.map((header) => {
                const colId = header.column.id;
                const isActiveSort = sort.column === colId;
                const isNameColumn = colId === "name";
                const isSizeColumn = colId === "size";
                const ariaSort = isActiveSort ? sort.direction : "none";

                return (
                  <th
                    key={header.id}
                    scope="col"
                    aria-label={isNameColumn ? "名称" : undefined}
                    aria-sort={ariaSort}
                    className="we:relative we:flex we:h-full we:min-w-0 we:items-center we:border-e-(length:--we-explorer-details-column-divider-width) we:border-we-border-divider we:p-0 we:font-normal"
                  >
                    {isNameColumn && <DetailsSelectAllCheckbox items={items} />}
                    <button
                      type="button"
                      onClick={() => handleSortClick(colId)}
                      className={cn(
                        "we-focus-ring we:relative we:flex we:h-full we:w-full we:min-w-0 we:appearance-none we:items-center we:border-0 we:bg-transparent we:text-(length:--we-font-caption) we:font-normal we:text-we-secondary we:transition-colors we:duration-100 we:hover:bg-we-subtle-hover we:active:bg-we-subtle-active",
                        isNameColumn ? "we:ps-[36px] we:pe-2" : "we:px-2",
                        isSizeColumn ? "we:justify-end" : "we:justify-start"
                      )}
                    >
                      {isActiveSort &&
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
          {rows.map((row, index) => (
            <DetailsRow
              key={row.id}
              item={row.original}
              rowIndex={index + 2}
              isActive={isActive}
              showFocusRing={showFocusRing}
              onFocusContent={focusListContainer}
              onActivateItem={onActivateItem}
              scheduleRename={scheduleRename}
              cancelPendingRename={cancelPendingRename}
            />
          ))}
        </tbody>
      </table>

      {/* 空目录或无搜索匹配时保留顶部表头，按 Windows 11 实测基准在表头下方全宽居中展示提示 */}
      {rows.length === 0 && (
        <div className="we:sticky we:left-0 we:mt-[6px] we:flex we:h-[35px] we:w-full we:items-center we:justify-center">
          <output className="we:text-(length:--we-font-body-compact) we:text-we-secondary">
            {emptyText}
          </output>
        </div>
      )}

      <MarqueeOverlay store={marqueeStore} />
    </div>
  );
}
