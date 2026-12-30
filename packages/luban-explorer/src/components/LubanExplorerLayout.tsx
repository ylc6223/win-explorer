import { cn } from "@win-explorer/ui/luban";
import { type KeyboardEvent, useCallback, useRef } from "react";
import { useFinderStoreApi, useLubanLayout } from "../context";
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
import { ExplorerContent } from "./content/ExplorerContent";
import { ConflictResolutionDialog } from "./dialogs/ConflictResolutionDialog";
import { DeleteConfirmDialog } from "./dialogs/DeleteConfirmDialog";
import { TransferTargetDialog } from "./dialogs/TransferTargetDialog";
import type { AddressBarHandle } from "./navigation/AddressBar";
import { NavigationBar } from "./navigation/NavigationBar";
import type { SearchBoxHandle } from "./navigation/SearchBox";
import { PreviewPane } from "./preview-pane/PreviewPane";
import { SidebarNav } from "./sidebar/SidebarNav";
import { StatusBar } from "./status-bar/StatusBar";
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
 * LUBAN 文件管理器双模式布局壳：
 * - `window` 模式：展示顶部标题栏，左侧边栏默认展开；
 * - `embedded` 模式：隐藏标题栏，左侧边栏默认收起；
 * - 支持侧栏拖拽调宽（双击复位）、实例级快捷键（Alt+D / Ctrl+L / Ctrl+F）、五种视图、预览面板与状态栏。
 */
export function LubanExplorerLayout({
  title,
  primaryAction,
  onWindowMinimize,
  onWindowMaximize,
  onWindowClose,
}: LubanExplorerLayoutProps) {
  const layoutRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const addressBarRef = useRef<AddressBarHandle>(null);
  const searchBoxRef = useRef<SearchBoxHandle>(null);
  const storeApi = useFinderStoreApi();
  const { layoutMode, sidebarOpen, previewOpen } = useLubanLayout();
  const {
    hasOpenDialog,
    deleteDialogItems,
    confirmDeleteDialog,
    cancelDeleteDialog,
    conflictRequest,
    resolveConflictDialog,
    cancelConflictDialog,
    transferTargetRequest,
    confirmTransferTargetDialog,
    cancelTransferTargetDialog,
    createFolderInDirectory,
    renameFolderInDirectory,
    deleteFolderInDirectory,
  } = useExplorerDialogs();

  const focusContentImmediately = useCallback(() => {
    contentRef.current?.focus({ preventScroll: true });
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
        className="le:relative le:flex le:h-full le:w-full le:flex-col le:overflow-hidden le:select-none le:bg-luban-panel le:text-luban-primary"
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

            <div
              className={cn(
                "le:relative le:flex le:min-h-0 le:flex-1 le:overflow-hidden le:bg-luban-content",
                layoutMode === "window" &&
                  "le:rounded-tl-luban-16 le:rounded-bl-luban-16 le:border le:border-solid le:border-luban-divider"
              )}
            >
              <main className="le:flex le:min-h-0 le:min-w-0 le:flex-1 le:flex-col le:overflow-hidden">
                <ExplorerContent
                  containerRef={contentRef}
                  isActive={currentActive.isActive}
                  showFocusRing={currentActive.isKeyboardFocus}
                />
              </main>

              {previewOpen && <PreviewPane />}

              <ExplorerToastViewport />
            </div>

            <StatusBar />
          </div>
        </div>

        <DeleteConfirmDialog
          items={deleteDialogItems}
          onConfirm={confirmDeleteDialog}
          onCancel={cancelDeleteDialog}
          onCloseAutoFocus={focusContentImmediately}
        />
        <ConflictResolutionDialog
          request={conflictRequest}
          onResolve={resolveConflictDialog}
          onCancel={cancelConflictDialog}
          onCloseAutoFocus={focusContentImmediately}
        />
        <TransferTargetDialog
          request={transferTargetRequest}
          onConfirm={confirmTransferTargetDialog}
          onCancel={cancelTransferTargetDialog}
          onCreateFolder={createFolderInDirectory}
          onRenameFolder={renameFolderInDirectory}
          onDeleteFolder={deleteFolderInDirectory}
          onCloseAutoFocus={focusContentImmediately}
        />
      </div>
    </ExplorerActiveContext.Provider>
  );
}
