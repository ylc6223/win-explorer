import { type FileItem, formatItemType, selectIsCut } from "@win-explorer/core";
import { FileIcon, cn } from "@win-explorer/ui/luban";
import { type MouseEvent, memo, useCallback } from "react";
import { useFinderStore, useFinderStoreApi } from "../../context";
import { useExplorerActiveSelector } from "../../hooks/useExplorerActive";
import { formatItemSize } from "./formatters";
import { getLubanItemSelectionClassName, handleItemSelectionClick } from "./selectionHelpers";

export interface ListViewProps {
  items: FileItem[];
  isActive?: boolean;
  showFocusRing?: boolean;
  onFocusContent?: () => void;
  onActivateItem?: (item: FileItem) => void;
}

interface ListRowProps {
  item: FileItem;
  isActive: boolean;
  showFocusRing: boolean;
  onFocusContent?: () => void;
  onActivateItem?: (item: FileItem) => void;
}

const ListRow = memo(function ListRow({
  item,
  isActive,
  showFocusRing,
  onFocusContent,
  onActivateItem,
}: ListRowProps) {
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

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: 列表行点击用于选择，键盘交互由外层容器统一管理
    <li
      data-path={item.path}
      data-selected={selected ? "true" : "false"}
      data-focused={focused ? "true" : "false"}
      data-cut={isCut ? "true" : "false"}
      title={item.name}
      onClick={(event) => {
        event.stopPropagation();
        handleItemSelectionClick(storeApi, item.path, event);
        onFocusContent?.();
      }}
      onDoubleClick={onActivateItem ? () => onActivateItem(item) : undefined}
      className={cn(
        "le:flex le:h-[var(--luban-size-32)] le:w-full le:cursor-pointer le:items-center le:gap-2 le:rounded-luban-6 le:border le:border-transparent le:px-2.5 le:select-none le:transition-colors le:duration-100",
        getLubanItemSelectionClassName({
          selected,
          focused,
          isActive: effectiveActive,
          showFocusRing: effectiveFocusRing,
        }),
        isCut && "le:opacity-50"
      )}
    >
      <FileIcon entry={item} size={16} className="le:shrink-0" />
      <span
        data-slot="item-name-label"
        className="le-text-body le:min-w-0 le:flex-1 le:truncate le:text-luban-primary"
      >
        {item.name}
      </span>
      <span className="le-text-caption le:hidden le:shrink-0 le:text-luban-secondary le:sm:inline">
        {formatItemType(item)}
      </span>
      <span className="le-text-caption le:w-[76px] le:shrink-0 le:text-right le:tabular-nums le:text-luban-hint">
        {formatItemSize(item)}
      </span>
    </li>
  );
});

/**
 * 紧凑列表视图：每行 32px 高，展示小图标、文件名、类型与大小。
 */
export function ListView({
  items,
  isActive = true,
  showFocusRing = false,
  onFocusContent,
  onActivateItem,
}: ListViewProps) {
  const storeApi = useFinderStoreApi();

  const handleContainerClick = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement | null;
      if (!target || target.closest("li[data-path]")) return;
      storeApi.getState().clearSelection();
      onFocusContent?.();
    },
    [onFocusContent, storeApi]
  );

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: 滚动区点击空白清空选区，键盘交互由外层容器统一管理
    <div
      data-slot="list-view"
      onClick={handleContainerClick}
      className="le-scroll le:min-h-0 le:flex-1 le:overflow-auto le:p-2 le:outline-none"
    >
      <ul
        aria-label="文件列表"
        className="le:m-0 le:flex le:list-none le:flex-col le:gap-0.5 le:p-0"
      >
        {items.map((item) => (
          <ListRow
            key={item.path}
            item={item}
            isActive={isActive}
            showFocusRing={showFocusRing}
            onFocusContent={onFocusContent}
            onActivateItem={onActivateItem}
          />
        ))}
      </ul>
    </div>
  );
}
