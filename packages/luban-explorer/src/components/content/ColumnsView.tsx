import {
  type FileItem,
  type FinderStoreApi,
  selectChildren,
  selectDirectory,
  selectIsCut,
  sortItems,
} from "@win-explorer/core";
import { LubanButton, LubanFileIcon, LubanIcon, cn } from "@win-explorer/ui/luban";
import {
  type MouseEvent,
  type MutableRefObject,
  type KeyboardEvent as ReactKeyboardEvent,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  isHiddenItem,
  useExplorerCommands,
  useExplorerTags,
  useFinderStore,
  useFinderStoreApi,
} from "../../context";
import { describeError } from "../../errors/messages";
import { useExplorerActiveSelector } from "../../hooks/useExplorerActive";
import { useSlowRenameClick } from "../../hooks/useSlowRenameClick";
import { InlineRenameInput } from "./InlineRenameInput";
import { getItemSelectionClassName } from "./selectionHelpers";

export interface ColumnsViewProps {
  /** 第 0 列（当前目录 / 搜索 / 标签筛选）已排序过滤的条目列表 */
  items: FileItem[];
  isActive?: boolean;
  showFocusRing?: boolean;
  onFocusContent?: () => void;
  onActivateItem?: (item: FileItem) => void;
  /** 供 ExplorerContent 在分栏视图下把方向键与 Home/End 委托给本组件处理 */
  keyDownHandlerRef?: MutableRefObject<((event: ReactKeyboardEvent<HTMLElement>) => void) | null>;
}

interface ColumnSelectionResult {
  colIndex: number;
  items: FileItem[];
}

function getOrderedColumnItems(storeApi: FinderStoreApi, dirPath: string): FileItem[] {
  const state = storeApi.getState();
  const raw = selectChildren(state, dirPath);
  const filtered = state.showHidden ? raw : raw.filter((item) => !isHiddenItem(item));
  return sortItems(filtered, state.sort, state.foldersFirst);
}

function handleColumnItemClick(
  storeApi: FinderStoreApi,
  columnItems: readonly FileItem[],
  path: string,
  event: Pick<MouseEvent, "ctrlKey" | "metaKey" | "shiftKey">
): void {
  const store = storeApi.getState();
  const mod = event.ctrlKey || event.metaKey;

  if (event.shiftKey) {
    const anchor = store.anchorPath;
    const anchorIdx = anchor ? columnItems.findIndex((i) => i.path === anchor) : -1;
    const targetIdx = columnItems.findIndex((i) => i.path === path);
    if (anchorIdx >= 0 && targetIdx >= 0) {
      const start = Math.min(anchorIdx, targetIdx);
      const end = Math.max(anchorIdx, targetIdx);
      const next = mod ? new Set(store.selectedPaths) : new Set<string>();
      for (let i = start; i <= end; i++) {
        const entry = columnItems[i];
        if (entry) next.add(entry.path);
      }
      store.setSelection(next, { anchorPath: anchor, focusedPath: path });
      return;
    }
    if (mod) {
      store.toggleSelection(path);
    } else {
      store.selectSingle(path);
    }
    return;
  }

  if (mod) {
    store.toggleSelection(path);
    return;
  }
  store.selectSingle(path);
}

interface ColumnRowProps {
  item: FileItem;
  colIndex: number;
  columnItems: readonly FileItem[];
  isExpandedInBranch: boolean;
  isActive: boolean;
  showFocusRing: boolean;
  onFocusContent?: () => void;
  onActivateItem?: (item: FileItem) => void;
  onSelectBranchItem: (colIndex: number, item: FileItem) => void;
  scheduleRename: (path: string) => void;
  cancelPendingRename: () => void;
}

const ColumnRow = memo(function ColumnRow({
  item,
  colIndex,
  columnItems,
  isExpandedInBranch,
  isActive,
  showFocusRing,
  onFocusContent,
  onActivateItem,
  onSelectBranchItem,
  scheduleRename,
  cancelPendingRename,
}: ColumnRowProps) {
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

  const branchHighlight = !selected && isExpandedInBranch;

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: 分栏行点击用于选择与展开子列，键盘交互由外层容器统一管理
    <li
      data-path={item.path}
      data-column-index={colIndex}
      data-selected={selected ? "true" : "false"}
      data-focused={focused ? "true" : "false"}
      data-expanded={isExpandedInBranch ? "true" : "false"}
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
        const mod = event.ctrlKey || event.metaKey;
        handleColumnItemClick(storeApi, columnItems, item.path, event);
        if (!mod && !event.shiftKey) {
          onSelectBranchItem(colIndex, item);
        }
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
        "le:flex le:h-8 le:w-full le:cursor-pointer le:items-center le:gap-2 le:rounded-luban-6 le:border le:border-solid le:px-2 le:select-none le:transition-colors le:duration-100",
        branchHighlight
          ? "le:border-transparent le:bg-luban-hover"
          : getItemSelectionClassName({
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
      {item.kind === "directory" && !isEditing && (
        <LubanIcon name="column-chevron" size={16} className="le:shrink-0" />
      )}
    </li>
  );
});

interface SubColumnPaneProps {
  dirPath: string;
  colIndex: number;
  expandedChildPath?: string;
  isActive: boolean;
  showFocusRing: boolean;
  onFocusContent?: () => void;
  onActivateItem?: (item: FileItem) => void;
  onSelectBranchItem: (colIndex: number, item: FileItem) => void;
  onEmptyAreaClick: () => void;
  scheduleRename: (path: string) => void;
  cancelPendingRename: () => void;
  registerColumnEl: (colIndex: number, el: HTMLDivElement | null) => void;
}

const SubColumnPane = memo(function SubColumnPane({
  dirPath,
  colIndex,
  expandedChildPath,
  isActive,
  showFocusRing,
  onFocusContent,
  onActivateItem,
  onSelectBranchItem,
  onEmptyAreaClick,
  scheduleRename,
  cancelPendingRename,
  registerColumnEl,
}: SubColumnPaneProps) {
  const storeApi = useFinderStoreApi();
  const directory = useFinderStore((s) => selectDirectory(s, dirPath));
  const rawChildren = useFinderStore((s) => selectChildren(s, dirPath));
  // 子列不属于目录树展开项。标签写入让缓存过期后，按需刷新仍显示的子列。
  useEffect(() => {
    if (directory?.stale && directory.status === "loaded") {
      storeApi.getState().loadDirectory(dirPath);
    }
  }, [dirPath, directory?.stale, directory?.status, storeApi]);
  const sort = useFinderStore((s) => s.sort);
  const foldersFirst = useFinderStore((s) => s.foldersFirst);
  const showHidden = useFinderStore((s) => s.showHidden);

  const items = useMemo(() => {
    const filtered = showHidden ? rawChildren : rawChildren.filter((item) => !isHiddenItem(item));
    return sortItems(filtered, sort, foldersFirst);
  }, [foldersFirst, rawChildren, showHidden, sort]);

  const handleRetry = useCallback(() => {
    void storeApi.getState().loadDirectory(dirPath, { force: true });
  }, [dirPath, storeApi]);

  const handleClick = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement | null;
      if (!target || target.closest("li[data-path]")) return;
      onEmptyAreaClick();
    },
    [onEmptyAreaClick]
  );

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: 点击列空白清空选区，键盘交互由外层容器统一管理
    <div
      ref={(el) => registerColumnEl(colIndex, el)}
      data-slot="columns-pane"
      data-column-index={colIndex}
      data-column-path={dirPath}
      onClick={handleClick}
      className="le-scroll le:flex le:h-full le:w-[314px] le:shrink-0 le:flex-col le:overflow-y-auto le:border-0 le:border-r le:border-solid le:border-luban-divider le:py-3 le:pr-4 le:pl-1"
    >
      {directory?.error ? (
        <div className="le:flex le:flex-1 le:flex-col le:items-center le:justify-center le:gap-3 le:p-4 le:text-center">
          <p role="alert" className="le-text-body le:m-0 le:text-luban-secondary">
            {describeError(directory.error, "list")}
          </p>
          <LubanButton variant="outline" size="sm" onClick={handleRetry}>
            重试
          </LubanButton>
        </div>
      ) : !directory || (directory.status === "loading" && items.length === 0) ? (
        <div className="le:flex le:flex-1 le:items-center le:justify-center le:p-4">
          <output className="le-text-body le:text-luban-secondary">正在加载...</output>
        </div>
      ) : items.length === 0 ? (
        <div className="le:flex le:flex-1 le:items-center le:justify-center le:p-4">
          <output className="le-text-body le:text-luban-hint">此文件夹为空</output>
        </div>
      ) : (
        <ul
          aria-label="文件列表"
          className="le:m-0 le:flex le:list-none le:flex-col le:gap-1 le:p-0"
        >
          {items.map((item) => (
            <ColumnRow
              key={item.path}
              item={item}
              colIndex={colIndex}
              columnItems={items}
              isExpandedInBranch={expandedChildPath === item.path}
              isActive={isActive}
              showFocusRing={showFocusRing}
              onFocusContent={onFocusContent}
              onActivateItem={onActivateItem}
              onSelectBranchItem={onSelectBranchItem}
              scheduleRename={scheduleRename}
              cancelPendingRename={cancelPendingRename}
            />
          ))}
        </ul>
      )}
    </div>
  );
});

/**
 * 分栏视图（Miller Columns，对齐 Figma `B06 · 分栏视图`）：
 * - 每列固定宽 314px（4px 左留白 + 294px 条目高亮 + 16px 右留白），独立纵向滚动，列间 1px 分隔线；
 * - 单击文件夹在右侧级联展开子列并复用 core 目录缓存；单击普通文件收起更深层子列并联动预览面板；
 * - 支持方向键上下移动、左右切列、Home/End、多选（Ctrl/Shift）、原地重命名与横向自动滚动。
 */
export function ColumnsView({
  items,
  isActive = true,
  showFocusRing = false,
  onFocusContent,
  onActivateItem,
  keyDownHandlerRef,
}: ColumnsViewProps) {
  const storeApi = useFinderStoreApi();
  const { commands } = useExplorerCommands();
  const { activeTagId } = useExplorerTags();
  const currentPath = useFinderStore((s) => s.currentPath);
  const cacheDirectories = useFinderStore((s) => {
    const loc = s.cache[s.currentLocationId];
    return loc?.directories;
  });

  const [expandedBranch, setExpandedBranch] = useState<string[]>([]);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const columnElsRef = useRef<Array<HTMLDivElement | null>>([]);
  const lastBranchKeyRef = useRef("");
  const lastRootKeyRef = useRef(`${currentPath}::${activeTagId ?? ""}`);

  const { scheduleRename, cancelPendingRename } = useSlowRenameClick((path) => {
    const state = storeApi.getState();
    if (state.selectedPaths.size === 1 && state.selectedPaths.has(path) && !state.editingPath) {
      commands.rename.run({ targetPath: path });
    }
  });

  const registerColumnEl = useCallback((colIndex: number, el: HTMLDivElement | null) => {
    columnElsRef.current[colIndex] = el;
  }, []);

  // 切换根目录或标签筛选模式时清空展开链
  useEffect(() => {
    const nextKey = `${currentPath}::${activeTagId ?? ""}`;
    if (lastRootKeyRef.current !== nextKey) {
      lastRootKeyRef.current = nextKey;
      setExpandedBranch([]);
    }
  }, [activeTagId, currentPath]);

  // 当展开链中的目录在父列缓存中已不存在（如被删除或重命名）时，自动截断分支
  useEffect(() => {
    if (expandedBranch.length === 0) return;
    let validLength = 0;
    for (let i = 0; i < expandedBranch.length; i++) {
      const targetPath = expandedBranch[i];
      if (!targetPath) break;
      if (i === 0) {
        const existsInRoot = items.some(
          (item) => item.path === targetPath && item.kind === "directory"
        );
        if (!existsInRoot) break;
      } else {
        const parentPath = expandedBranch[i - 1];
        const parentDir = parentPath ? cacheDirectories?.[parentPath] : undefined;
        if (!parentDir) break;
        if (parentDir.status === "loading" && parentDir.paths.length === 0) {
          // 父列仍在加载时保持现状，避免闪断
          validLength = expandedBranch.length;
          break;
        }
        if (!parentDir.paths.includes(targetPath)) break;
      }
      validLength = i + 1;
    }
    if (validLength < expandedBranch.length) {
      setExpandedBranch((prev) => prev.slice(0, validLength));
    }
  }, [cacheDirectories, expandedBranch, items]);

  // 展开链增加时自动横向滚到最新列
  useEffect(() => {
    const key = expandedBranch.join("\n");
    if (key === lastBranchKeyRef.current) return;
    const prevDepth = lastBranchKeyRef.current ? lastBranchKeyRef.current.split("\n").length : 0;
    lastBranchKeyRef.current = key;
    if (expandedBranch.length > prevDepth) {
      const newestEl = columnElsRef.current[expandedBranch.length];
      newestEl?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    }
  }, [expandedBranch]);

  const scrollItemIntoView = useCallback((path: string, colIndex?: number) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    if (colIndex !== undefined) {
      columnElsRef.current[colIndex]?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    }
    const elements = container.querySelectorAll<HTMLElement>("[data-path]");
    for (const el of elements) {
      if (el.dataset.path === path) {
        el.scrollIntoView?.({ block: "nearest", inline: "nearest" });
        return;
      }
    }
  }, []);

  const handleSelectBranchItem = useCallback(
    (colIndex: number, item: FileItem) => {
      if (item.kind === "directory") {
        setExpandedBranch((prev) => {
          if (prev.length === colIndex + 1 && prev[colIndex] === item.path) {
            return prev;
          }
          return [...prev.slice(0, colIndex), item.path];
        });
        void storeApi.getState().loadDirectory(item.path);
      } else {
        setExpandedBranch((prev) => (prev.length <= colIndex ? prev : prev.slice(0, colIndex)));
      }
    },
    [storeApi]
  );

  const handleEmptyAreaClick = useCallback(() => {
    cancelPendingRename();
    storeApi.getState().clearSelection();
    onFocusContent?.();
  }, [cancelPendingRename, onFocusContent, storeApi]);

  const handleRootColumnClick = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement | null;
      if (!target || target.closest("li[data-path]")) return;
      handleEmptyAreaClick();
    },
    [handleEmptyAreaClick]
  );

  const findFocusedColumn = useCallback(
    (focusedPath: string | null): ColumnSelectionResult => {
      if (focusedPath) {
        if (items.some((item) => item.path === focusedPath)) {
          return { colIndex: 0, items };
        }
        for (let i = 0; i < expandedBranch.length; i++) {
          const dirPath = expandedBranch[i];
          if (!dirPath) continue;
          const colItems = getOrderedColumnItems(storeApi, dirPath);
          if (colItems.some((item) => item.path === focusedPath)) {
            return { colIndex: i + 1, items: colItems };
          }
        }
      }
      return { colIndex: 0, items };
    },
    [expandedBranch, items, storeApi]
  );

  const handleKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLElement>) => {
      const store = storeApi.getState();
      const focusedPath = store.focusedPath;

      if (event.key === "ArrowRight") {
        const { colIndex, items: colItems } = findFocusedColumn(focusedPath);
        if (colItems.length === 0) return;
        const currentIdx = focusedPath ? colItems.findIndex((i) => i.path === focusedPath) : -1;
        const currentItem = currentIdx >= 0 ? colItems[currentIdx] : colItems[0];
        if (!currentItem) return;

        event.preventDefault();
        if (currentItem.kind !== "directory") {
          store.selectSingle(currentItem.path);
          handleSelectBranchItem(colIndex, currentItem);
          scrollItemIntoView(currentItem.path, colIndex);
          return;
        }

        const alreadyExpanded = expandedBranch[colIndex] === currentItem.path;
        if (!alreadyExpanded) {
          handleSelectBranchItem(colIndex, currentItem);
        } else {
          void store.loadDirectory(currentItem.path);
        }

        const childItems = getOrderedColumnItems(storeApi, currentItem.path);
        const firstChild = childItems[0];
        if (firstChild) {
          store.selectSingle(firstChild.path);
          scrollItemIntoView(firstChild.path, colIndex + 1);
        } else {
          scrollItemIntoView(currentItem.path, colIndex);
        }
        return;
      }

      if (event.key === "ArrowLeft") {
        const { colIndex } = findFocusedColumn(focusedPath);
        if (colIndex <= 0) return;
        const parentPath = expandedBranch[colIndex - 1];
        if (!parentPath) return;

        event.preventDefault();
        store.selectSingle(parentPath);
        setExpandedBranch((prev) => prev.slice(0, colIndex));
        scrollItemIntoView(parentPath, colIndex - 1);
        return;
      }

      if (
        event.key === "ArrowUp" ||
        event.key === "ArrowDown" ||
        event.key === "Home" ||
        event.key === "End"
      ) {
        const { colIndex, items: colItems } = findFocusedColumn(focusedPath);
        if (colItems.length === 0) return;
        event.preventDefault();

        const currentIdx = focusedPath ? colItems.findIndex((i) => i.path === focusedPath) : -1;
        let nextIdx = 0;
        if (event.key === "Home") {
          nextIdx = 0;
        } else if (event.key === "End") {
          nextIdx = colItems.length - 1;
        } else if (event.key === "ArrowDown") {
          nextIdx = currentIdx < 0 ? 0 : Math.min(currentIdx + 1, colItems.length - 1);
        } else {
          nextIdx = currentIdx < 0 ? colItems.length - 1 : Math.max(currentIdx - 1, 0);
        }

        const nextItem = colItems[nextIdx];
        if (!nextItem) return;

        const mod = event.ctrlKey || event.metaKey;
        if (event.shiftKey) {
          const anchor = store.anchorPath;
          const anchorIdx = anchor ? colItems.findIndex((i) => i.path === anchor) : -1;
          if (anchorIdx >= 0) {
            const start = Math.min(anchorIdx, nextIdx);
            const end = Math.max(anchorIdx, nextIdx);
            const nextSet = mod ? new Set(store.selectedPaths) : new Set<string>();
            for (let i = start; i <= end; i++) {
              const entry = colItems[i];
              if (entry) nextSet.add(entry.path);
            }
            store.setSelection(nextSet, { anchorPath: anchor, focusedPath: nextItem.path });
          } else {
            store.selectSingle(nextItem.path);
          }
        } else if (mod) {
          store.setFocusedPath(nextItem.path);
        } else {
          store.selectSingle(nextItem.path);
          handleSelectBranchItem(colIndex, nextItem);
        }

        scrollItemIntoView(nextItem.path, colIndex);
      }
    },
    [expandedBranch, findFocusedColumn, handleSelectBranchItem, scrollItemIntoView, storeApi]
  );

  useEffect(() => {
    if (!keyDownHandlerRef) return;
    keyDownHandlerRef.current = handleKeyDown;
    return () => {
      if (keyDownHandlerRef.current === handleKeyDown) {
        keyDownHandlerRef.current = null;
      }
    };
  }, [handleKeyDown, keyDownHandlerRef]);

  return (
    <div
      ref={scrollContainerRef}
      data-slot="columns-view"
      className="le-scroll le:flex le:min-h-0 le:flex-1 le:overflow-x-auto le:overflow-y-hidden le:outline-none"
    >
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: 点击列空白清空选区，键盘交互由外层容器统一管理 */}
      <div
        ref={(el) => registerColumnEl(0, el)}
        data-slot="columns-pane"
        data-column-index={0}
        data-column-path={currentPath}
        onClick={handleRootColumnClick}
        className="le-scroll le:flex le:h-full le:w-[314px] le:shrink-0 le:flex-col le:overflow-y-auto le:border-0 le:border-r le:border-solid le:border-luban-divider le:py-3 le:pr-4 le:pl-1"
      >
        <ul
          aria-label="文件列表"
          className="le:m-0 le:flex le:list-none le:flex-col le:gap-1 le:p-0"
        >
          {items.map((item) => (
            <ColumnRow
              key={item.path}
              item={item}
              colIndex={0}
              columnItems={items}
              isExpandedInBranch={expandedBranch[0] === item.path}
              isActive={isActive}
              showFocusRing={showFocusRing}
              onFocusContent={onFocusContent}
              onActivateItem={onActivateItem}
              onSelectBranchItem={handleSelectBranchItem}
              scheduleRename={scheduleRename}
              cancelPendingRename={cancelPendingRename}
            />
          ))}
        </ul>
      </div>

      {expandedBranch.map((dirPath, idx) => (
        <SubColumnPane
          key={dirPath}
          dirPath={dirPath}
          colIndex={idx + 1}
          expandedChildPath={expandedBranch[idx + 1]}
          isActive={isActive}
          showFocusRing={showFocusRing}
          onFocusContent={onFocusContent}
          onActivateItem={onActivateItem}
          onSelectBranchItem={handleSelectBranchItem}
          onEmptyAreaClick={handleEmptyAreaClick}
          scheduleRename={scheduleRename}
          cancelPendingRename={cancelPendingRename}
          registerColumnEl={registerColumnEl}
        />
      ))}
    </div>
  );
}
