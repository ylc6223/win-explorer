import type { FileItem } from "@win-explorer/core";
import { FileIcon, WinCheckbox, cn } from "@win-explorer/ui";
import { type CSSProperties, type MouseEvent, memo, useCallback, useRef } from "react";
import { useFinderStore, useFinderStoreApi } from "../../context";
import { useExplorerCommands } from "../../context/ExplorerOperationsContext";
import { useExplorerActiveSelector } from "../../hooks/useExplorerActive";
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

interface LargeIconsItemProps {
  item: FileItem;
  isActive: boolean;
  showFocusRing: boolean;
  onFocusContent: () => void;
  onActivateItem?: (item: FileItem) => void;
  scheduleRename: (path: string) => void;
  cancelPendingRename: () => void;
}

/**
 * 大图标视图单个条目：独立订阅自身的选中/焦点/重命名/剪切状态，
 * 框选变化时只重渲染状态发生改变的卡片。
 */
const LargeIconsItem = memo(function LargeIconsItem({
  item,
  isActive,
  showFocusRing,
  onFocusContent,
  onActivateItem,
  scheduleRename,
  cancelPendingRename,
}: LargeIconsItemProps) {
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
  // 仅在当前项被选中或聚焦时才关心实例活跃态/键盘焦点框，避免点击获焦时牵动全部未选中项重渲染
  const effectiveActive = useExplorerActiveSelector(
    (snapshot) => (selected || focused ? snapshot.isActive : true),
    isActive
  );
  const effectiveFocusRing = useExplorerActiveSelector(
    (snapshot) => (focused ? snapshot.isKeyboardFocus : false),
    showFocusRing
  );

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: 列表项点击用于选择，键盘交互由外层 ExplorerContent 统一管理。
    <li
      data-path={item.path}
      data-selected={selected ? "true" : "false"}
      data-focused={focused ? "true" : "false"}
      data-cut={isCut ? "true" : "false"}
      title={isEditing ? undefined : item.name}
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
      className={cn(
        // 暂停卡片悬停颜色过渡：大量图标同时进出框选时避免连续触发样式重算，且原生 Win11 悬停为瞬时切换
        // "we:transition-colors we:duration-75",
        "we:group we:relative we:flex we:min-h-(--we-explorer-large-cell-height) we:w-(--we-explorer-large-cell-width) we:flex-col we:items-center we:self-start we:gap-1 we:rounded-we-control we:border we:border-transparent we:px-1 we:pt-1 we:pb-1.5 we:text-center we:select-none",
        getItemSelectionClassName({
          selected,
          focused,
          isActive: effectiveActive,
          showFocusRing: effectiveFocusRing,
        }),
        isEditing && "we:z-20"
      )}
    >
      <div
        className={cn(
          // 暂停复选框透明度过渡：避免大批量框选进出时触发连续样式过渡
          // "we:transition-opacity we:duration-75",
          "we:absolute we:top-[4px] we:left-[4px] we:z-10 we:flex we:items-center",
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
          onFinish={onFocusContent}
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
});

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
  const { commands } = useExplorerCommands();
  const { scheduleRename, cancelPendingRename } = useSlowRenameClick((path) => {
    const state = storeApi.getState();
    if (state.selectedPaths.size === 1 && state.selectedPaths.has(path) && !state.editingPath) {
      commands.rename.run({ targetPath: path });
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
        {items.map((item) => (
          <LargeIconsItem
            key={item.path}
            item={item}
            isActive={isActive}
            showFocusRing={showFocusRing}
            onFocusContent={focusListContainer}
            onActivateItem={onActivateItem}
            scheduleRename={scheduleRename}
            cancelPendingRename={cancelPendingRename}
          />
        ))}
      </ul>
      <MarqueeOverlay store={marqueeStore} />
    </div>
  );
}
