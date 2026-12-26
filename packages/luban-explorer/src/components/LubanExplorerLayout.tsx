import { createVisibleItemsSelector } from "@win-explorer/core";
import { cn } from "@win-explorer/ui/luban";
import { type KeyboardEvent, useCallback, useMemo, useRef } from "react";
import { useFinderStore, useFinderStoreApi, useLubanView } from "../context";
import { useExplorerDialogs } from "../context/ExplorerOperationsContext";
import { ExplorerToastViewport } from "../context/ExplorerToastContext";
import { ExplorerActiveContext, useExplorerActive } from "../hooks/useExplorerActive";
import {
  DEFAULT_SIDEBAR_WIDTH,
  MIN_SIDEBAR_WIDTH,
  useSidebarResize,
} from "../hooks/useSidebarResize";
import type { LubanPrimaryAction } from "../types";
import { CommandBar } from "./command-bar/CommandBar";
import type { AddressBarHandle } from "./navigation/AddressBar";
import { NavigationBar } from "./navigation/NavigationBar";
import type { SearchBoxHandle } from "./navigation/SearchBox";
import { SidebarNav } from "./sidebar/SidebarNav";
import { TitleBar } from "./title-bar/TitleBar";

export interface LubanExplorerLayoutProps {
  /** 窗口标题（仅 window 模式显示） */
  title?: string;
  /** 命令栏主业务按钮扩展位 */
  primaryAction?: LubanPrimaryAction;
  onWindowMinimize?: () => void;
  onWindowMaximize?: () => void;
  onWindowClose?: () => void;
}

/**
 * 第二批阶段的主内容占位区，用于展示当前目录/搜索/标签筛选状态与隐藏文件过滤结果；
 * 第三批将替换为五种正式文件视图与底部状态栏。
 */
function ContentPlaceholder() {
  const { activeTagId, tagFilterState, viewMode } = useLubanView();
  const currentPath = useFinderStore((s) => s.currentPath);
  const searchQuery = useFinderStore((s) => s.search.query);
  const searchStatus = useFinderStore((s) => s.search.status);
  const selectVisibleItems = useMemo(() => createVisibleItemsSelector(), []);
  const visibleItems = useFinderStore(selectVisibleItems);

  const items = activeTagId ? tagFilterState.items : visibleItems;
  const isLoading = activeTagId
    ? tagFilterState.status === "loading"
    : searchStatus === "searching";

  return (
    <div
      data-slot="content-placeholder"
      data-view-mode={viewMode}
      className="le-scroll le:flex le:h-full le:flex-col le:gap-2 le:overflow-auto le:p-4"
    >
      <div className="le-text-caption le:text-luban-hint">
        {activeTagId
          ? `标签筛选（${activeTagId}）`
          : searchQuery
            ? `搜索“${searchQuery}”`
            : `当前路径：${currentPath}`}
        {` · 视图：${viewMode}`}
      </div>
      {isLoading ? (
        <div className="le-text-body le:text-luban-secondary">正在加载...</div>
      ) : items.length === 0 ? (
        <div className="le-text-body le:text-luban-hint">暂无匹配项目</div>
      ) : (
        <ul className="le:m-0 le:flex le:list-none le:flex-col le:gap-1 le:p-0">
          {items.map((item) => (
            <li
              key={item.path}
              data-slot="placeholder-item"
              className="le-text-body le:rounded-luban-6 le:px-2 le:py-1 le:text-luban-primary le:hover:bg-luban-hover"
            >
              {item.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * LUBAN 文件管理器双模式布局壳：
 * - `window` 模式：展示顶部标题栏，左侧边栏默认展开；
 * - `embedded` 模式：隐藏标题栏，左侧边栏默认收起；
 * - 支持侧栏拖拽调宽（双击复位）、实例级快捷键（Alt+D / Ctrl+L / Ctrl+F）与右侧预览面板开关。
 */
export function LubanExplorerLayout({
  title,
  primaryAction,
  onWindowMinimize,
  onWindowMaximize,
  onWindowClose,
}: LubanExplorerLayoutProps) {
  const layoutRef = useRef<HTMLDivElement>(null);
  const addressBarRef = useRef<AddressBarHandle>(null);
  const searchBoxRef = useRef<SearchBoxHandle>(null);
  const storeApi = useFinderStoreApi();
  const { layoutMode, sidebarOpen, previewOpen } = useLubanView();
  const { hasOpenDialog } = useExplorerDialogs();

  const focusContentImmediately = useCallback(() => {
    layoutRef.current
      ?.querySelector<HTMLElement>('[data-slot="explorer-content"]')
      ?.focus({ preventScroll: true });
  }, []);

  const restoreContentFocus = useCallback(() => {
    requestAnimationFrame(() => {
      focusContentImmediately();
    });
  }, [focusContentImmediately]);

  const { activeStore, onFocusCapture, onBlurCapture, onPointerDownCapture, onKeyDownCapture } =
    useExplorerActive(layoutRef);
  const currentActive = activeStore.getSnapshot();
  const { sidebarWidth, maxSidebarWidth, isResizing, handlePointerDown, handleDoubleClick } =
    useSidebarResize(layoutRef);

  // 组件实例级快捷键（仅在根容器内生效，不监听 window）
  const handleRootKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (hasOpenDialog) return;
      const key = event.key.toLowerCase();
      const isAltD =
        event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && key === "d";
      const isModL =
        (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && key === "l";
      if (isAltD || isModL) {
        event.preventDefault();
        addressBarRef.current?.enterEditMode();
        return;
      }

      const isModF =
        (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && key === "f";
      if (isModF && storeApi.getState().capabilities.search) {
        event.preventDefault();
        searchBoxRef.current?.focusSearchInput();
      }
    },
    [hasOpenDialog, storeApi]
  );

  return (
    <ExplorerActiveContext.Provider value={activeStore}>
      <div
        ref={layoutRef}
        data-active={currentActive.isActive ? "true" : "false"}
        data-focus-visible={currentActive.isKeyboardFocus ? "true" : "false"}
        onFocusCapture={onFocusCapture}
        onBlurCapture={onBlurCapture}
        onPointerDownCapture={onPointerDownCapture}
        onKeyDownCapture={onKeyDownCapture}
        onKeyDown={handleRootKeyDown}
        className="le:relative le:flex le:h-full le:w-full le:flex-col le:overflow-hidden le:select-none le:bg-luban-window le:text-luban-primary"
      >
        {layoutMode === "window" && (
          <TitleBar
            title={title}
            onMinimize={onWindowMinimize}
            onMaximize={onWindowMaximize}
            onClose={onWindowClose}
          />
        )}

        <div className="le:flex le:min-h-0 le:flex-1 le:overflow-hidden">
          {sidebarOpen && (
            <>
              <SidebarNav width={sidebarWidth} />
              {/* biome-ignore lint/a11y/useSemanticElements: 可拖拽窗口分隔线需要垂直语义并包裹指示线，按 WAI-ARIA Window Splitter 规范使用 div[role="separator"] */}
              <div
                role="separator"
                tabIndex={0}
                aria-orientation="vertical"
                aria-label="调整侧边栏宽度"
                aria-valuemin={MIN_SIDEBAR_WIDTH}
                aria-valuemax={maxSidebarWidth}
                aria-valuenow={sidebarWidth ?? DEFAULT_SIDEBAR_WIDTH}
                data-slot="sidebar-resizer"
                data-resizing={isResizing ? "true" : "false"}
                onPointerDown={handlePointerDown}
                onDoubleClick={handleDoubleClick}
                className={cn(
                  "le:group le:relative le:z-10 le:-mx-[2px] le:w-1 le:shrink-0 le:cursor-col-resize le:select-none le:outline-none",
                  isResizing && "le:bg-luban-selected"
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "le:pointer-events-none le:absolute le:inset-y-0 le:left-1/2 le:w-px le:-translate-x-1/2 le:transition-colors le:duration-150",
                    isResizing
                      ? "le:bg-luban-accent"
                      : "le:bg-transparent le:group-hover:bg-luban-accent"
                  )}
                />
              </div>
            </>
          )}

          <div className="le:flex le:min-h-0 le:min-w-0 le:flex-1 le:flex-col le:overflow-hidden">
            <NavigationBar
              addressBarRef={addressBarRef}
              searchBoxRef={searchBoxRef}
              onRestoreFocus={restoreContentFocus}
            />
            <CommandBar primaryAction={primaryAction} />

            <div className="le:flex le:min-h-0 le:flex-1 le:overflow-hidden le:bg-luban-content">
              <main
                data-slot="explorer-content"
                tabIndex={-1}
                className="le:flex le:min-h-0 le:min-w-0 le:flex-1 le:flex-col le:overflow-hidden le:outline-none"
              >
                <ContentPlaceholder />
              </main>

              {previewOpen && (
                <aside
                  data-slot="preview-pane"
                  aria-label="预览与详情"
                  className="le:flex le:w-[280px] le:shrink-0 le:flex-col le:border-l le:border-luban-divider le:bg-luban-panel le:p-4"
                >
                  <span className="le-text-body le:text-luban-hint">
                    预览面板占位（第三批实现）
                  </span>
                </aside>
              )}
            </div>
          </div>
        </div>

        <ExplorerToastViewport />
      </div>
    </ExplorerActiveContext.Provider>
  );
}
