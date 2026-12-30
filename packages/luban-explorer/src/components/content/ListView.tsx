import { type FileItem, selectIsCut } from "@win-explorer/core";
import { LubanFileIcon, cn } from "@win-explorer/ui/luban";
import { type MouseEvent, memo, useCallback, useRef } from "react";
import { useFinderStore, useFinderStoreApi } from "../../context";
import { useExplorerCommands } from "../../context/ExplorerOperationsContext";
import { useExplorerActiveSelector } from "../../hooks/useExplorerActive";
import { useMarqueeSelection } from "../../hooks/useMarqueeSelection";
import { useSlowRenameClick } from "../../hooks/useSlowRenameClick";
import { InlineRenameInput } from "./InlineRenameInput";
import { MarqueeOverlay } from "./MarqueeOverlay";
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
  onSelectItem: (path: string, event: Pick<MouseEvent, "ctrlKey" | "metaKey" | "shiftKey">) => void;
  scheduleRename: (path: string) => void;
  cancelPendingRename: () => void;
}

const ListRow = memo(function ListRow({
  item,
  isActive,
  showFocusRing,
  onFocusContent,
  onActivateItem,
  onSelectItem,
  scheduleRename,
  cancelPendingRename,
}: ListRowProps) {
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

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: 列表行点击用于选择，键盘交互由外层容器统一管理
    <li
      data-path={item.path}
      data-selected={selected ? "true" : "false"}
      data-focused={focused ? "true" : "false"}
      data-cut={isCut ? "true" : "false"}
      title={isEditing ? undefined : item.name}
      onClick={(event) => {
        event.stopPropagation();
        const currentSelected = storeApi.getState().selectedPaths;
        const wasSoleSelected =
          !event.ctrlKey &&
          !event.metaKey &&
          !event.shiftKey &&
          currentSelected.size === 1 &&
          currentSelected.has(item.path);
        onSelectItem(item.path, event);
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
      className={cn(
        "le:flex le:h-[28px] le:w-[254px] le:cursor-pointer le:items-center le:gap-2 le:rounded-luban-6 le:border le:border-solid le:px-2 le:select-none le:transition-colors le:duration-100",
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
      <LubanFileIcon entry={item} size={16} className="le:shrink-0" />
      {isEditing ? (
        <InlineRenameInput item={item} align="left" onFinish={onFocusContent} />
      ) : (
        <span
          data-slot="item-name-label"
          className="le-text-body le:min-w-0 le:flex-1 le:truncate le:text-luban-primary"
        >
          {item.name}
        </span>
      )}
    </li>
  );
});

/**
 * 多列紧凑列表视图（对齐 Figma `B04 · 列表`：纵向流式排列，每项 28px 高、16px 图标 + 单行省略名称）。
 */
export function ListView({
  items,
  isActive = true,
  showFocusRing = false,
  onFocusContent,
  onActivateItem,
}: ListViewProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const itemsRef = useRef<readonly FileItem[]>(items);
  itemsRef.current = items;
  const storeApi = useFinderStoreApi();
  const { commands } = useExplorerCommands();

  const handleSelectItem = useCallback(
    (path: string, event: Pick<MouseEvent, "ctrlKey" | "metaKey" | "shiftKey">) => {
      handleItemSelectionClick(storeApi, path, event, itemsRef.current);
    },
    [storeApi]
  );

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
    itemSelector: "li[data-path]",
    onFocusContent,
  });

  const handleContainerClick = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (consumeJustDragged()) return;
      const target = event.target as HTMLElement | null;
      if (!target || target.closest("li[data-path]")) return;
      cancelPendingRename();
      storeApi.getState().clearSelection();
      onFocusContent?.();
    },
    [cancelPendingRename, consumeJustDragged, onFocusContent, storeApi]
  );

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: 滚动区点击空白清空选区与框选，键盘交互由外层容器统一管理
    <div
      ref={scrollContainerRef}
      data-slot="list-view"
      onPointerDown={handleMarqueePointerDown}
      onClick={handleContainerClick}
      className="le-scroll le:relative le:min-h-0 le:flex-1 le:overflow-auto le:p-3 le:outline-none"
    >
      <ul
        aria-label="文件列表"
        className="le:m-0 le:grid le:h-full le:list-none le:auto-cols-[254px] le:grid-flow-col le:grid-rows-[repeat(auto-fill,28px)] le:content-start le:gap-x-1 le:gap-y-1 le:p-0"
      >
        {items.map((item) => (
          <ListRow
            key={item.path}
            item={item}
            isActive={isActive}
            showFocusRing={showFocusRing}
            onFocusContent={onFocusContent}
            onActivateItem={onActivateItem}
            onSelectItem={handleSelectItem}
            scheduleRename={scheduleRename}
            cancelPendingRename={cancelPendingRename}
          />
        ))}
      </ul>
      <MarqueeOverlay store={marqueeStore} />
    </div>
  );
}
