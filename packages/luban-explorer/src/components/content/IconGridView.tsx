import { type FileItem, selectIsCut } from "@win-explorer/core";
import { LubanFileIcon, cn } from "@win-explorer/ui/luban";
import { type CSSProperties, type MouseEvent, memo, useCallback, useRef } from "react";
import { useFinderStore, useFinderStoreApi } from "../../context";
import { useExplorerCommands } from "../../context/ExplorerOperationsContext";
import { useExplorerActiveSelector } from "../../hooks/useExplorerActive";
import { useMarqueeSelection } from "../../hooks/useMarqueeSelection";
import { useSlowRenameClick } from "../../hooks/useSlowRenameClick";
import { InlineRenameInput } from "./InlineRenameInput";
import { MarqueeOverlay } from "./MarqueeOverlay";
import { getLubanItemSelectionClassName, handleItemSelectionClick } from "./selectionHelpers";

export type IconGridSize = "large" | "medium" | "small";

interface IconGridConfig {
  iconSize: number;
  renameAlign: "left" | "center";
  gridStyle: CSSProperties;
  itemClassName: string;
  labelClassName: string;
}

const ICON_GRID_CONFIGS: Record<IconGridSize, IconGridConfig> = {
  large: {
    iconSize: 96,
    renameAlign: "center",
    gridStyle: {
      gridTemplateColumns: "repeat(auto-fill, 128px)",
      gap: "4px",
    },
    itemClassName:
      "le:w-[128px] le:rounded-luban-8 le:flex-col le:items-center le:self-start le:gap-1 le:px-2 le:py-1.5 le:text-center",
    labelClassName:
      "le-text-body le:line-clamp-2 le:w-full le:break-words le:[overflow-wrap:anywhere]",
  },
  medium: {
    iconSize: 48,
    renameAlign: "center",
    gridStyle: {
      gridTemplateColumns: "repeat(auto-fill, 76px)",
      gap: "4px",
    },
    itemClassName:
      "le:w-[76px] le:rounded-luban-8 le:flex-col le:items-center le:self-start le:gap-1 le:px-2 le:py-1.5 le:text-center",
    labelClassName:
      "le-text-body le:line-clamp-2 le:w-full le:break-words le:[overflow-wrap:anywhere]",
  },
  small: {
    iconSize: 16,
    renameAlign: "left",
    gridStyle: {
      gridTemplateColumns: "repeat(auto-fill, 180px)",
      gap: "4px",
    },
    itemClassName:
      "le:h-[28px] le:w-[180px] le:rounded-luban-6 le:flex-row le:items-center le:gap-2 le:px-2 le:py-1.5",
    labelClassName: "le-text-body le:min-w-0 le:flex-1 le:truncate le:text-left",
  },
};

export interface IconGridViewProps {
  size: IconGridSize;
  slotName: string;
  items: FileItem[];
  isActive?: boolean;
  showFocusRing?: boolean;
  onFocusContent?: () => void;
  onActivateItem?: (item: FileItem) => void;
}

interface IconGridItemProps {
  item: FileItem;
  config: IconGridConfig;
  isActive: boolean;
  showFocusRing: boolean;
  onFocusContent?: () => void;
  onActivateItem?: (item: FileItem) => void;
  onSelectItem: (path: string, event: Pick<MouseEvent, "ctrlKey" | "metaKey" | "shiftKey">) => void;
  scheduleRename: (path: string) => void;
  cancelPendingRename: () => void;
}

const IconGridItem = memo(function IconGridItem({
  item,
  config,
  isActive,
  showFocusRing,
  onFocusContent,
  onActivateItem,
  onSelectItem,
  scheduleRename,
  cancelPendingRename,
}: IconGridItemProps) {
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
    // biome-ignore lint/a11y/useKeyWithClickEvents: 列表项点击用于选择，键盘交互由外层容器统一管理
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
        "le:flex le:cursor-pointer le:border le:border-solid le:select-none le:transition-colors le:duration-100",
        config.itemClassName,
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
      <LubanFileIcon entry={item} size={config.iconSize} className="le:shrink-0" />
      {isEditing ? (
        <InlineRenameInput
          item={item}
          align={config.renameAlign}
          onFinish={onFocusContent}
          className="le:w-full"
        />
      ) : (
        <span
          data-slot="item-name-label"
          className={cn("le:text-luban-primary", config.labelClassName)}
        >
          {item.name}
        </span>
      )}
    </li>
  );
});

/**
 * 大/中/小图标视图共用网格组件：统一处理胶囊选中态、剪切半透明态、框选与慢速二次单击重命名。
 */
export function IconGridView({
  size,
  slotName,
  items,
  isActive = true,
  showFocusRing = false,
  onFocusContent,
  onActivateItem,
}: IconGridViewProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const itemsRef = useRef<readonly FileItem[]>(items);
  itemsRef.current = items;
  const storeApi = useFinderStoreApi();
  const { commands } = useExplorerCommands();
  const config = ICON_GRID_CONFIGS[size];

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
      data-slot={slotName}
      onPointerDown={handleMarqueePointerDown}
      onClick={handleContainerClick}
      className="le-scroll le:relative le:min-h-0 le:flex-1 le:overflow-auto le:p-3 le:outline-none"
    >
      <ul
        aria-label="文件列表"
        style={config.gridStyle}
        className="le:m-0 le:grid le:list-none le:p-0"
      >
        {items.map((item) => (
          <IconGridItem
            key={item.path}
            item={item}
            config={config}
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
