import {
  type FileItem,
  createVisibleItemsSelector,
  selectDirectory,
  sortItems,
} from "@win-explorer/core";
import { LubanButton } from "@win-explorer/ui/luban";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { useFinderOpenFile, useFinderStore, useFinderStoreApi, useLubanView } from "../../context";
import { useExplorerCommands, useExplorerDialogs } from "../../context/ExplorerOperationsContext";
import { describeError } from "../../errors/messages";
import { useExplorerKeyboard } from "../../hooks/useExplorerKeyboard";
import { ColumnsView } from "./ColumnsView";
import { DetailsView } from "./DetailsView";
import { ExplorerContextMenu } from "./ExplorerContextMenu";
import { LargeIconsView } from "./LargeIconsView";
import { ListView } from "./ListView";
import { MediumIconsView } from "./MediumIconsView";
import { SmallIconsView } from "./SmallIconsView";

export interface ExplorerContentProps {
  /** 主内容区外层容器 ref（供布局层还原焦点） */
  containerRef?: React.RefObject<HTMLDivElement | null>;
  isActive?: boolean;
  showFocusRing?: boolean;
}

/**
 * LUBAN 主内容容器：
 * - 统一管理加载中、空目录、出错重试三种状态；
 * - 共享排序规则与选中状态，在五种视图（大/中/小图标、列表、详细信息）间切换。
 */
export function ExplorerContent({
  containerRef,
  isActive = true,
  showFocusRing = false,
}: ExplorerContentProps) {
  const localRef = useRef<HTMLDivElement>(null);
  const contentRef = containerRef ?? localRef;
  const columnsKeyDownRef = useRef<((event: ReactKeyboardEvent<HTMLElement>) => void) | null>(null);
  const storeApi = useFinderStoreApi();
  const openFile = useFinderOpenFile();
  const { commands, config } = useExplorerCommands();
  const { hasOpenDialog } = useExplorerDialogs();
  const { viewMode, activeTagId, setActiveTagId, tagFilterState, refreshActiveTag } =
    useLubanView();

  const selectVisibleItems = useMemo(() => createVisibleItemsSelector(), []);
  const directory = useFinderStore(selectDirectory);
  const canSearch = useFinderStore((s) => s.capabilities.search);
  const search = useFinderStore((s) => s.search);
  const sort = useFinderStore((s) => s.sort);
  const foldersFirst = useFinderStore((s) => s.foldersFirst);
  const rawItems = useFinderStore((s) => selectVisibleItems(s, s.currentPath));

  const isTagMode = activeTagId !== null;
  const isSearchingMode = !isTagMode && canSearch && search.query.trim().length > 0;
  const isSearchError = isSearchingMode && search.status === "error";

  const lastValidItemsRef = useRef<FileItem[]>(rawItems);
  if (!isSearchingMode || search.status === "done") {
    lastValidItemsRef.current = rawItems;
  }

  const items = useMemo(() => {
    if (isTagMode) {
      return sortItems(tagFilterState.items, sort, foldersFirst);
    }
    return isSearchError ? lastValidItemsRef.current : rawItems;
  }, [foldersFirst, isSearchError, isTagMode, rawItems, sort, tagFilterState.items]);

  const emptyText = isTagMode
    ? "该标签下暂无文件"
    : isSearchingMode && search.status === "done"
      ? "没有与搜索条件匹配的项"
      : "此文件夹为空";

  const focusContent = useCallback(() => {
    contentRef.current?.focus({ preventScroll: true });
  }, [contentRef]);

  const handleActivateItem = useCallback(
    (item: FileItem) => {
      if (item.kind === "directory") {
        setActiveTagId(null);
        void storeApi.getState().navigate(item.path);
        return;
      }
      openFile(item);
    },
    [openFile, setActiveTagId, storeApi]
  );

  const handleRetry = useCallback(() => {
    if (isTagMode) {
      refreshActiveTag();
      return;
    }
    void storeApi.getState().refresh();
  }, [isTagMode, refreshActiveTag, storeApi]);

  const handleKeyDown = useExplorerKeyboard({
    containerRef: contentRef,
    storeApi,
    items,
    viewMode,
    commands,
    shortcuts: config.shortcuts,
    hasOpenDialog,
    columnsKeyDownRef,
  });

  let body: ReactNode;

  if (isTagMode && tagFilterState.status === "loading") {
    body = (
      <div className="le:flex le:flex-1 le:items-center le:justify-center le:p-6">
        <output className="le-text-body le:text-luban-secondary">正在加载标签文件...</output>
      </div>
    );
  } else if (isTagMode && tagFilterState.status === "error") {
    body = (
      <div className="le:flex le:flex-1 le:flex-col le:items-center le:justify-center le:gap-3 le:p-6 le:text-center">
        <p role="alert" className="le-text-body le:m-0 le:text-luban-secondary">
          加载标签文件失败：{tagFilterState.error ?? "请稍后重试"}
        </p>
        <LubanButton variant="outline" size="sm" onClick={handleRetry}>
          重试
        </LubanButton>
      </div>
    );
  } else if (isSearchingMode && search.status === "searching" && search.results === null) {
    body = (
      <div className="le:flex le:flex-1 le:items-center le:justify-center le:p-6">
        <output className="le-text-body le:text-luban-secondary">正在搜索...</output>
      </div>
    );
  } else if (!isTagMode && directory?.error) {
    body = (
      <div className="le:flex le:flex-1 le:flex-col le:items-center le:justify-center le:gap-3 le:p-6 le:text-center">
        <p role="alert" className="le-text-body le:m-0 le:text-luban-secondary">
          {describeError(directory.error, "list")}
        </p>
        <LubanButton variant="outline" size="sm" onClick={handleRetry}>
          重试
        </LubanButton>
      </div>
    );
  } else if (
    !isTagMode &&
    !isSearchingMode &&
    (!directory || (directory.status === "loading" && items.length === 0))
  ) {
    body = (
      <div className="le:flex le:flex-1 le:items-center le:justify-center le:p-6">
        <output className="le-text-body le:text-luban-secondary">正在加载...</output>
      </div>
    );
  } else if (viewMode === "details") {
    body = (
      <DetailsView
        items={items}
        isActive={isActive}
        showFocusRing={showFocusRing}
        onFocusContent={focusContent}
        onActivateItem={handleActivateItem}
        emptyText={emptyText}
      />
    );
  } else if (items.length === 0) {
    body = (
      <div className="le:flex le:flex-1 le:items-center le:justify-center le:p-6">
        <output className="le-text-body le:text-luban-hint">{emptyText}</output>
      </div>
    );
  } else if (viewMode === "columns") {
    body = (
      <ColumnsView
        items={items}
        isActive={isActive}
        showFocusRing={showFocusRing}
        onFocusContent={focusContent}
        onActivateItem={handleActivateItem}
        keyDownHandlerRef={columnsKeyDownRef}
      />
    );
  } else if (viewMode === "medium-icons") {
    body = (
      <MediumIconsView
        items={items}
        isActive={isActive}
        showFocusRing={showFocusRing}
        onFocusContent={focusContent}
        onActivateItem={handleActivateItem}
      />
    );
  } else if (viewMode === "small-icons") {
    body = (
      <SmallIconsView
        items={items}
        isActive={isActive}
        showFocusRing={showFocusRing}
        onFocusContent={focusContent}
        onActivateItem={handleActivateItem}
      />
    );
  } else if (viewMode === "list") {
    body = (
      <ListView
        items={items}
        isActive={isActive}
        showFocusRing={showFocusRing}
        onFocusContent={focusContent}
        onActivateItem={handleActivateItem}
      />
    );
  } else {
    body = (
      <LargeIconsView
        items={items}
        isActive={isActive}
        showFocusRing={showFocusRing}
        onFocusContent={focusContent}
        onActivateItem={handleActivateItem}
      />
    );
  }

  return (
    <div
      ref={contentRef}
      data-slot="explorer-content"
      data-view-mode={viewMode}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: 主内容区需要可聚焦以承接键盘导航与焦点还原
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="le:flex le:min-h-0 le:min-w-0 le:flex-1 le:flex-col le:outline-none"
    >
      <ExplorerContextMenu items={items}>{body}</ExplorerContextMenu>
    </div>
  );
}
