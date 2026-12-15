import { WinToastViewport, cn } from "@win-explorer/ui";
import { type KeyboardEvent, type ReactNode, useCallback, useRef } from "react";
import { useFinderStoreApi } from "../context";
import { useExplorerOperations } from "../context/ExplorerOperationsContext";
import { ExplorerActiveContext, useExplorerActive } from "../hooks/useExplorerActive";
import {
  DEFAULT_SIDEBAR_WIDTH,
  MIN_SIDEBAR_WIDTH,
  useSidebarResize,
} from "../hooks/useSidebarResize";
import { CommandBar } from "./command-bar/CommandBar";
import { ExplorerContent } from "./content/ExplorerContent";
import { ConflictResolutionDialog } from "./dialogs/ConflictResolutionDialog";
import { DeleteConfirmDialog } from "./dialogs/DeleteConfirmDialog";
import type { AddressBarHandle } from "./navigation/AddressBar";
import { NavigationBar } from "./navigation/NavigationBar";
import type { SearchBoxHandle } from "./navigation/SearchBox";
import { SidebarNav } from "./sidebar/SidebarNav";
import { StatusBar } from "./status-bar/StatusBar";

export interface ExplorerLayoutProps {
  /** 自定义主内容区；未传入时默认渲染内置的 ExplorerContent */
  children?: ReactNode;
}

/**
 * 资源管理器的四区域布局框架（顶部导航与命令栏、左侧边栏、主内容区、底部状态栏），
 * 未传入自定义内容时默认渲染内置文件视图。
 */
export function ExplorerLayout({ children }: ExplorerLayoutProps) {
  const layoutRef = useRef<HTMLDivElement>(null);
  const addressBarRef = useRef<AddressBarHandle>(null);
  const searchBoxRef = useRef<SearchBoxHandle>(null);
  const storeApi = useFinderStoreApi();
  const hasCustomChildren = children !== undefined;
  const {
    hasOpenDialog,
    deleteDialogItems,
    confirmDeleteDialog,
    cancelDeleteDialog,
    conflictRequest,
    resolveConflictDialog,
    cancelConflictDialog,
    toasts,
    dismissToast,
  } = useExplorerOperations();

  const restoreContentFocus = useCallback(() => {
    requestAnimationFrame(() => {
      layoutRef.current
        ?.querySelector<HTMLElement>('[data-slot="explorer-content"]')
        ?.focus({ preventScroll: true });
    });
  }, []);

  const handleConfirmDelete = useCallback(() => {
    confirmDeleteDialog();
    restoreContentFocus();
  }, [confirmDeleteDialog, restoreContentFocus]);

  const handleCancelDelete = useCallback(() => {
    cancelDeleteDialog();
    restoreContentFocus();
  }, [cancelDeleteDialog, restoreContentFocus]);

  const handleResolveConflict = useCallback(
    (resolution: Parameters<typeof resolveConflictDialog>[0]) => {
      resolveConflictDialog(resolution);
      restoreContentFocus();
    },
    [resolveConflictDialog, restoreContentFocus]
  );

  const handleCancelConflict = useCallback(() => {
    cancelConflictDialog();
    restoreContentFocus();
  }, [cancelConflictDialog, restoreContentFocus]);
  const { activeStore, onFocusCapture, onBlurCapture, onPointerDownCapture, onKeyDownCapture } =
    useExplorerActive(layoutRef);
  const currentActive = activeStore.getSnapshot();
  const { sidebarWidth, maxSidebarWidth, isResizing, handlePointerDown, handleDoubleClick } =
    useSidebarResize(layoutRef);

  // 组件实例级快捷键（仅在组件根容器内生效，绝不监听 window）：
  // Alt+D / Ctrl(Cmd)+L 切入地址栏编辑，Ctrl(Cmd)+F 聚焦搜索框（仅当数据源支持搜索时）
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
        className="we:relative we:flex we:h-full we:w-full we:flex-col we:overflow-hidden we:select-none we:bg-we-canvas we:text-we-primary"
      >
        <header
          className="we:shrink-0 we:border-b we:border-we-border-divider"
          style={{ background: "var(--we-bg-chrome)" }}
        >
          <NavigationBar
            addressBarRef={addressBarRef}
            searchBoxRef={searchBoxRef}
            onRestoreFocus={restoreContentFocus}
          />
          <CommandBar />
        </header>

        <div className="we:flex we:min-h-0 we:flex-1 we:overflow-hidden">
          <SidebarNav width={sidebarWidth} />
          {/* biome-ignore lint/a11y/useSemanticElements: 可拖拽窗口分隔线需要垂直语义并包裹指示线，按 WAI-ARIA Window Splitter 规范使用 div[role="separator"] */}
          <div
            role="separator"
            tabIndex={0}
            aria-orientation="vertical"
            aria-label="调整导航窗格宽度"
            aria-valuemin={MIN_SIDEBAR_WIDTH}
            aria-valuemax={maxSidebarWidth}
            aria-valuenow={sidebarWidth ?? DEFAULT_SIDEBAR_WIDTH}
            data-slot="sidebar-resizer"
            data-resizing={isResizing ? "true" : "false"}
            onPointerDown={handlePointerDown}
            onDoubleClick={handleDoubleClick}
            className={cn(
              "we:group we:relative we:z-10 we:-mx-[2px] we:w-1 we:shrink-0 we:cursor-col-resize we:select-none we:outline-none",
              isResizing && "we:bg-we-accent/25"
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "we:pointer-events-none we:absolute we:inset-y-0 we:left-1/2 we:w-px we:-translate-x-1/2 we:transition-colors we:duration-150",
                isResizing
                  ? "we:bg-we-accent"
                  : "we:bg-transparent we:group-hover:bg-we-border-control-strong"
              )}
            />
          </div>
          <main
            className={cn(
              "we:flex we:min-h-0 we:min-w-0 we:flex-1 we:flex-col we:bg-we-content",
              hasCustomChildren ? "we-scroll we:overflow-auto" : "we:overflow-hidden"
            )}
          >
            {hasCustomChildren ? children : <ExplorerContent />}
          </main>
        </div>

        <StatusBar />

        <DeleteConfirmDialog
          items={deleteDialogItems}
          onConfirm={handleConfirmDelete}
          onCancel={handleCancelDelete}
        />
        <ConflictResolutionDialog
          request={conflictRequest}
          onResolve={handleResolveConflict}
          onCancel={handleCancelConflict}
        />
        <WinToastViewport items={toasts} onDismiss={dismissToast} />
      </div>
    </ExplorerActiveContext.Provider>
  );
}
