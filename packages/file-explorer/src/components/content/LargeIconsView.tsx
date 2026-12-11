import type { FileItem } from "@win-explorer/core";
import { FileIcon, WinCheckbox, cn } from "@win-explorer/ui";
import { type CSSProperties, type MouseEvent, useCallback, useRef } from "react";
import { useFinderStore, useFinderStoreApi } from "../../context";
import { useExplorerOperations } from "../../context/ExplorerOperationsContext";
import { useMarqueeSelection } from "../../hooks/useMarqueeSelection";
import { useSlowRenameClick } from "../../hooks/useSlowRenameClick";
import { InlineRenameInput } from "./InlineRenameInput";
import { MarqueeOverlay } from "./MarqueeOverlay";
import { getItemSelectionClassName, handleItemSelectionClick } from "./selectionHelpers";

const LARGE_ICONS_GRID_STYLE: CSSProperties = {
  gridTemplateColumns: "repeat(auto-fill, var(--we-explorer-large-cell-width))",
  columnGap: "calc(var(--we-explorer-large-column-pitch) - var(--we-explorer-large-cell-width))",
  rowGap: "calc(var(--we-explorer-large-row-pitch) - var(--we-explorer-large-cell-height))",
};

export interface LargeIconsViewProps {
  /** 当前目录已排序与过滤的文件条目 */
  items: FileItem[];
  /** 当前资源管理器实例是否处于激活焦点状态 */
  isActive?: boolean;
  /** 是否显示 1px 键盘焦点黑框 */
  showFocusRing?: boolean;
  /** 点击条目或空白区时将焦点移回主内容区容器 */
  onFocusContent?: () => void;
  /** 双击某一项（文件夹或文件）时触发 */
  onActivateItem?: (item: FileItem) => void;
}

/**
 * Windows 11 大图标网格视图。
 * 单元格尺寸与列行距使用 explorer.css 中的 --we-explorer-large-* 尺寸变量，
 * 同一行内采用顶对齐（self-start），避免长文件名换行拉高同行其他图标或导致图标错位。
 */
export function LargeIconsView({
  items,
  isActive = true,
  showFocusRing = false,
  onFocusContent,
  onActivateItem,
}: LargeIconsViewProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const storeApi = useFinderStoreApi();
  const selectedPaths = useFinderStore((s) => s.selectedPaths);
  const focusedPath = useFinderStore((s) => s.focusedPath);
  const editingPath = useFinderStore((s) => s.editingPath);
  const clipboard = useFinderStore((s) => s.clipboard);
  const currentLocationId = useFinderStore((s) => s.currentLocationId);
  const { startRename } = useExplorerOperations();
  const { scheduleRename, cancelPendingRename } = useSlowRenameClick((path) => {
    const state = storeApi.getState();
    if (state.selectedPaths.size === 1 && state.selectedPaths.has(path) && !state.editingPath) {
      startRename(path);
    }
  });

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
    itemSelector: "li[data-path]",
    onFocusContent: focusListContainer,
  });

  const handleContainerClick = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (consumeJustDragged()) return;
      const target = event.target as HTMLElement | null;
      if (!target || target.closest("li[data-path]")) return;
      storeApi.getState().clearSelection();
      focusListContainer();
    },
    [consumeJustDragged, storeApi, focusListContainer]
  );

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: 列表滚动区承接空白点击清空与框选，键盘事件由外层 ExplorerContent 统一处理。
    <div
      ref={scrollContainerRef}
      data-slot="large-icons-viewport"
      onPointerDown={handleMarqueePointerDown}
      onClick={handleContainerClick}
      className="we-scroll we:relative we:min-h-0 we:flex-1 we:overflow-auto we:outline-none"
    >
      <ul
        data-slot="large-icons-list"
        aria-label="文件列表"
        style={LARGE_ICONS_GRID_STYLE}
        className="we:m-0 we:grid we:list-none we:px-[14px] we:py-[6px]"
      >
        {items.map((item) => {
          const selected = selectedPaths.has(item.path);
          const focused = focusedPath === item.path;
          const isEditing = editingPath === item.path;
          const isCut =
            clipboard?.mode === "cut" &&
            clipboard.locationId === currentLocationId &&
            clipboard.paths.includes(item.path);

          return (
            // biome-ignore lint/a11y/useKeyWithClickEvents: 列表项点击用于选择，键盘交互由外层 ExplorerContent 统一管理。
            <li
              key={item.path}
              data-path={item.path}
              data-selected={selected ? "true" : "false"}
              data-focused={focused ? "true" : "false"}
              data-cut={isCut ? "true" : "false"}
              title={isEditing ? undefined : item.name}
              onClick={(event) => {
                const wasSoleSelected =
                  !event.ctrlKey &&
                  !event.metaKey &&
                  !event.shiftKey &&
                  selectedPaths.size === 1 &&
                  selectedPaths.has(item.path);
                handleItemSelectionClick(storeApi, item.path, event);
                focusListContainer();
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
              className={cn(
                "we:group we:relative we:flex we:min-h-(--we-explorer-large-cell-height) we:w-(--we-explorer-large-cell-width) we:flex-col we:items-center we:self-start we:gap-1 we:rounded-we-control we:border we:border-transparent we:px-1 we:pt-1 we:pb-1.5 we:text-center we:select-none we:transition-colors we:duration-75",
                getItemSelectionClassName({ selected, focused, isActive, showFocusRing }),
                isEditing && "we:z-20"
              )}
            >
              <div
                className={cn(
                  "we:absolute we:top-[4px] we:left-[4px] we:z-10 we:flex we:items-center we:transition-opacity we:duration-75",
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
                  "we:flex we:h-[88px] we:w-full we:shrink-0 we:items-end we:justify-center",
                  isCut && "we:opacity-50"
                )}
              >
                <FileIcon entry={item} size={88} className="we:shrink-0" />
              </span>
              {isEditing ? (
                <InlineRenameInput
                  item={item}
                  align="center"
                  onFinish={focusListContainer}
                  className="we:w-full"
                />
              ) : (
                <span
                  data-slot="item-name-label"
                  className={cn(
                    "we:w-full we:break-words we:[overflow-wrap:anywhere] we:text-(length:--we-font-caption) we:leading-[1.35] we:text-we-primary",
                    isCut && "we:opacity-50"
                  )}
                >
                  {item.name}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <MarqueeOverlay store={marqueeStore} />
    </div>
  );
}
