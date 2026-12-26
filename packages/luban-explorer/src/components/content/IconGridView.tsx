import { type FileItem, selectIsCut } from "@win-explorer/core";
import { FileIcon, cn } from "@win-explorer/ui/luban";
import { type CSSProperties, type MouseEvent, memo, useCallback } from "react";
import { useFinderStore, useFinderStoreApi } from "../../context";
import { useExplorerActiveSelector } from "../../hooks/useExplorerActive";
import { getLubanItemSelectionClassName, handleItemSelectionClick } from "./selectionHelpers";

export type IconGridSize = "large" | "medium" | "small";

interface IconGridConfig {
  iconSize: number;
  gridStyle: CSSProperties;
  itemClassName: string;
  labelClassName: string;
}

const ICON_GRID_CONFIGS: Record<IconGridSize, IconGridConfig> = {
  large: {
    iconSize: 64,
    gridStyle: {
      gridTemplateColumns: "repeat(auto-fill, 96px)",
      gap: "12px",
    },
    itemClassName:
      "le:w-[96px] le:flex-col le:items-center le:self-start le:gap-1.5 le:px-2 le:py-2 le:text-center",
    labelClassName:
      "le-text-body le:line-clamp-2 le:w-full le:break-words le:[overflow-wrap:anywhere]",
  },
  medium: {
    iconSize: 48,
    gridStyle: {
      gridTemplateColumns: "repeat(auto-fill, 84px)",
      gap: "10px",
    },
    itemClassName:
      "le:w-[84px] le:flex-col le:items-center le:self-start le:gap-1.5 le:px-1.5 le:py-2 le:text-center",
    labelClassName:
      "le-text-body le:line-clamp-2 le:w-full le:break-words le:[overflow-wrap:anywhere]",
  },
  small: {
    iconSize: 24,
    gridStyle: {
      gridTemplateColumns: "repeat(auto-fill, 168px)",
      gap: "6px",
    },
    itemClassName: "le:h-[36px] le:w-[168px] le:flex-row le:items-center le:gap-2 le:px-2 le:py-1",
    labelClassName: "le-text-body le:min-w-0 le:flex-1 le:truncate le:text-left",
  },
};

export interface IconGridViewProps {
  /** 图标档位（大/中/小） */
  size: IconGridSize;
  /** 根容器 data-slot 标识 */
  slotName: string;
  /** 已排序与过滤的条目列表 */
  items: FileItem[];
  /** 实例是否处于激活焦点状态 */
  isActive?: boolean;
  /** 是否显示键盘焦点环 */
  showFocusRing?: boolean;
  /** 点击条目或空白后将焦点交回主内容区 */
  onFocusContent?: () => void;
  /** 双击激活条目（进入目录或打开文件） */
  onActivateItem?: (item: FileItem) => void;
}

interface IconGridItemProps {
  item: FileItem;
  config: IconGridConfig;
  isActive: boolean;
  showFocusRing: boolean;
  onFocusContent?: () => void;
  onActivateItem?: (item: FileItem) => void;
}

const IconGridItem = memo(function IconGridItem({
  item,
  config,
  isActive,
  showFocusRing,
  onFocusContent,
  onActivateItem,
}: IconGridItemProps) {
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
    // biome-ignore lint/a11y/useKeyWithClickEvents: 列表项点击用于选择，键盘交互由外层容器统一管理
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
        "le:flex le:cursor-pointer le:rounded-luban-8 le:border le:border-transparent le:select-none le:transition-colors le:duration-100",
        config.itemClassName,
        getLubanItemSelectionClassName({
          selected,
          focused,
          isActive: effectiveActive,
          showFocusRing: effectiveFocusRing,
        }),
        isCut && "le:opacity-50"
      )}
    >
      <FileIcon entry={item} size={config.iconSize} className="le:shrink-0" />
      <span
        data-slot="item-name-label"
        className={cn("le:text-luban-primary", config.labelClassName)}
      >
        {item.name}
      </span>
    </li>
  );
});

/**
 * 大/中/小图标视图共用网格组件：统一处理胶囊选中态、剪切半透明态、悬停反馈与空白点击清空。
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
  const storeApi = useFinderStoreApi();
  const config = ICON_GRID_CONFIGS[size];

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
      data-slot={slotName}
      onClick={handleContainerClick}
      className="le-scroll le:min-h-0 le:flex-1 le:overflow-auto le:p-4 le:outline-none"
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
          />
        ))}
      </ul>
    </div>
  );
}
