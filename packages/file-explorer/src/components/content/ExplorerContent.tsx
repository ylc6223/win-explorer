import { type FileItem, createVisibleItemsSelector, selectDirectory } from "@win-explorer/core";
import { WinButton } from "@win-explorer/ui";
import { type ReactNode, useCallback, useEffect, useMemo, useRef } from "react";
import {
  useFinderOpenFile,
  useFinderStore,
  useFinderStoreApi,
  useFinderViewMode,
} from "../../context";
import { useExplorerOperations } from "../../context/ExplorerOperationsContext";
import { useExplorerNotify } from "../../context/ExplorerToastContext";
import { useExplorerKeyboard } from "../../hooks/useExplorerKeyboard";
import { DetailsView } from "./DetailsView";
import { ExplorerContextMenu } from "./ExplorerContextMenu";
import { LargeIconsView } from "./LargeIconsView";

export interface ExplorerContentProps {
  /** 当前资源管理器实例是否处于激活焦点状态 */
  isActive?: boolean;
  /** 是否显示 1px 键盘焦点黑框（仅键盘导航时为 true） */
  showFocusRing?: boolean;
}

/**
 * 资源管理器默认的主内容区。
 *
 * 外层使用稳定的可聚焦容器承载键盘导航与焦点隔离，确保在加载中、空目录、
 * 切换目录及切换视图时焦点不会意外丢失到文档根节点。
 */
export function ExplorerContent({ isActive = true, showFocusRing = false }: ExplorerContentProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  // 读取当前视图模式（只订阅视图上下文，不和其他状态混在一起）
  const [viewMode] = useFinderViewMode();
  const storeApi = useFinderStoreApi();
  const openFile = useFinderOpenFile();
  const operations = useExplorerOperations();
  const notify = useExplorerNotify();
  // 为当前组件实例创建带缓存的 selector，避免每次渲染都生成新的列表数组
  const selectVisibleItems = useMemo(() => createVisibleItemsSelector(), []);
  // 订阅当前目录的元信息（加载状态、错误等）、搜索状态以及排序和筛选后的文件列表
  const directory = useFinderStore(selectDirectory);
  const canSearch = useFinderStore((state) => state.capabilities.search);
  const search = useFinderStore((state) => state.search);
  const rawItems = useFinderStore((state) => selectVisibleItems(state, state.currentPath));

  const isSearchingMode = canSearch && search.query.trim().length > 0;
  const isSearchError = isSearchingMode && search.status === "error";

  // 搜索中或搜索失败时保留上一次有效列表，避免冲掉当前目录或退化为本地筛选
  const lastValidItemsRef = useRef<FileItem[]>(rawItems);
  if (!isSearchingMode || search.status === "done") {
    lastValidItemsRef.current = rawItems;
  }
  const items = isSearchError ? lastValidItemsRef.current : rawItems;

  // 搜索出错时通过容器内轻提示告知用户，不单独占用整个内容区
  const lastNotifiedErrorRef = useRef<unknown>(null);
  useEffect(() => {
    if (!isSearchError || !search.error) {
      lastNotifiedErrorRef.current = null;
      return;
    }
    if (lastNotifiedErrorRef.current === search.error) return;
    lastNotifiedErrorRef.current = search.error;
    const message = search.error.message.trim() || "无法完成搜索";
    notify("error", `搜索失败：${message}`);
  }, [isSearchError, notify, search.error]);

  const emptyText =
    isSearchingMode && search.status === "done" ? "没有与搜索条件匹配的项。" : "此文件夹为空。";

  const focusContent = useCallback(() => {
    contentRef.current?.focus({ preventScroll: true });
  }, []);

  // 双击或回车：目录直接进入，普通文件交由宿主 onOpenFile 处理
  const handleActivateItem = useCallback(
    (item: FileItem) => {
      if (item.kind === "directory") {
        void storeApi.getState().navigate(item.path);
        return;
      }
      openFile(item);
    },
    [storeApi, openFile]
  );

  const handleKeyDown = useExplorerKeyboard({
    containerRef: contentRef,
    storeApi,
    items,
    viewMode,
    onActivateItem: handleActivateItem,
    operations,
  });

  // 加载出错时点击“重试”强制重新拉取当前目录
  const handleRetry = useCallback(() => {
    void storeApi.getState().refresh();
  }, [storeApi]);

  let body: ReactNode;

  if (isSearchingMode && search.status === "searching" && search.results === null) {
    body = (
      <div className="we:flex we:flex-1 we:items-center we:justify-center we:p-6">
        <output className="we:text-(length:--we-font-body-compact) we:text-we-secondary">
          正在搜索...
        </output>
      </div>
    );
  } else if (directory?.error) {
    const errorMessage = directory.error.message.trim() || "无法加载当前目录";
    body = (
      <div className="we:flex we:flex-1 we:flex-col we:items-center we:justify-center we:gap-3 we:p-6 we:text-center">
        <p
          role="alert"
          className="we:m-0 we:text-(length:--we-font-body-compact) we:text-we-secondary"
        >
          目录加载失败：{errorMessage}
        </p>
        <WinButton variant="standard" size="sm" onClick={handleRetry}>
          重试
        </WinButton>
      </div>
    );
  } else if (
    !isSearchingMode &&
    (!directory || (directory.status === "loading" && items.length === 0))
  ) {
    // 目录尚未加载完成且暂无缓存数据时显示加载提示；已有旧数据时保留列表避免闪烁
    body = (
      <div className="we:flex we:flex-1 we:items-center we:justify-center we:p-6">
        <output className="we:text-(length:--we-font-body-compact) we:text-we-secondary">
          正在加载...
        </output>
      </div>
    );
  } else if (viewMode === "large-icons") {
    // 大图标视图无表头，空目录或无搜索匹配时直接在内容区顶部居中提示
    body =
      items.length === 0 ? (
        <div className="we:flex we:flex-1 we:justify-center we:px-4 we:pt-6 we:text-center">
          <output className="we:text-(length:--we-font-body-compact) we:text-we-secondary">
            {emptyText}
          </output>
        </div>
      ) : (
        <LargeIconsView
          items={items}
          isActive={isActive}
          showFocusRing={showFocusRing}
          onFocusContent={focusContent}
          onActivateItem={handleActivateItem}
        />
      );
  } else {
    // 详细信息视图在空目录或无搜索匹配时同样交由 DetailsView 渲染，以保留表头并对齐 Windows 11 实测基准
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
  }

  return (
    <div
      ref={contentRef}
      data-slot="explorer-content"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: 主内容区容器需要可聚焦以按实例隔离键盘导航与快捷键。
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="we:flex we:min-h-0 we:min-w-0 we:flex-1 we:flex-col we:outline-none"
    >
      <ExplorerContextMenu items={items} onActivateItem={handleActivateItem}>
        {body}
      </ExplorerContextMenu>
    </div>
  );
}
