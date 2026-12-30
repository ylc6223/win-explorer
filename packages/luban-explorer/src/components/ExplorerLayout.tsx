import { cn } from "@win-explorer/ui/luban";
import { type KeyboardEvent, type RefObject, useCallback, useRef } from "react";
import { useExplorerLayout, useFinderStoreApi, useHasOpenDialog } from "../context";
import { ExplorerToastViewport } from "../context/ExplorerToastContext";
import { ExplorerActiveContext, useExplorerActive } from "../hooks/useExplorerActive";
import { useSidebarResize } from "../hooks/useSidebarResize";
import type { LubanCommandBarActionsRenderer } from "../types";
import { CommandBar } from "./command-bar/CommandBar";
import { ExplorerContent } from "./content/ExplorerContent";
import { ExplorerDialogs } from "./dialogs/ExplorerDialogs";
import type { AddressBarHandle } from "./navigation/AddressBar";
import { NavigationBar } from "./navigation/NavigationBar";
import type { SearchBoxHandle } from "./navigation/SearchBox";
import { PreviewPane } from "./preview-pane/PreviewPane";
import { SidebarNav } from "./sidebar/SidebarNav";
import { SidebarResizer } from "./sidebar/SidebarResizer";
import { StatusBar } from "./status-bar/StatusBar";

export interface ExplorerLayoutProps {
  /** 命令栏业务扩展区插槽 */
  renderCommandBarActions?: LubanCommandBarActionsRenderer;
}

/** 内容区外框样式：位于 `<LubanWindow />` 内时切换为左侧 16px 圆角卡片 */
const CONTENT_STAGE_CLASS = cn(
  "le:relative le:flex le:min-h-0 le:flex-1 le:overflow-hidden le:bg-luban-content",
  "le:in-[[data-slot=luban-window]]:rounded-tl-luban-16",
  "le:in-[[data-slot=luban-window]]:rounded-bl-luban-16",
  "le:in-[[data-slot=luban-window]]:border",
  "le:in-[[data-slot=luban-window]]:border-solid",
  "le:in-[[data-slot=luban-window]]:border-luban-divider"
);

/** 判断是否按下定位地址栏快捷键（Alt+D / Ctrl+L / Cmd+L） */
function isAddressBarShortcut(event: KeyboardEvent<HTMLDivElement>): boolean {
  const key = event.key.toLowerCase();
  const isAltD = event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && key === "d";
  const isModL =
    (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && key === "l";
  return isAltD || isModL;
}

/** 判断是否按下聚焦搜索框快捷键（Ctrl+F / Cmd+F） */
function isSearchShortcut(event: KeyboardEvent<HTMLDivElement>): boolean {
  const key = event.key.toLowerCase();
  return (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && key === "f";
}

/** 处理组件实例范围内的快捷键（仅监听根容器，不绑定全局 window） */
function useLayoutShortcuts(
  addressBarRef: RefObject<AddressBarHandle | null>,
  searchBoxRef: RefObject<SearchBoxHandle | null>
) {
  const storeApi = useFinderStoreApi();
  const hasOpenDialog = useHasOpenDialog();

  return useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (hasOpenDialog) return;

      if (isAddressBarShortcut(event)) {
        event.preventDefault();
        addressBarRef.current?.enterEditMode();
        return;
      }

      if (isSearchShortcut(event) && storeApi.getState().capabilities.search) {
        event.preventDefault();
        searchBoxRef.current?.focusSearchInput();
      }
    },
    [addressBarRef, hasOpenDialog, searchBoxRef, storeApi]
  );
}

/**
 * LUBAN 文件管理器主体布局：
 * - 位于 `<LubanWindow />` 内部时自动采用浅灰壳 + 左侧 16px 圆角内容区；
 * - 独立使用时采用扁平白底内嵌风格；
 * - 整合侧栏拖拽调宽（双击复位）、实例级快捷键、六种视图、预览面板、状态栏与操作弹窗。
 */
export function ExplorerLayout({ renderCommandBarActions }: ExplorerLayoutProps) {
  const layoutRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const addressBarRef = useRef<AddressBarHandle>(null);
  const searchBoxRef = useRef<SearchBoxHandle>(null);

  const { sidebarOpen, previewOpen } = useExplorerLayout();
  const { activeStore, onFocusCapture, onBlurCapture, onPointerDownCapture, onKeyDownCapture } =
    useExplorerActive(layoutRef);
  const { sidebarWidth, maxSidebarWidth, isResizing, handlePointerDown, handleDoubleClick } =
    useSidebarResize(layoutRef);
  const currentActive = activeStore.getSnapshot();

  const focusContentImmediately = useCallback(() => {
    contentRef.current?.focus({ preventScroll: true });
  }, []);

  const restoreContentFocus = useCallback(() => {
    requestAnimationFrame(focusContentImmediately);
  }, [focusContentImmediately]);

  const handleRootKeyDown = useLayoutShortcuts(addressBarRef, searchBoxRef);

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
        <div className="le:flex le:min-h-0 le:flex-1 le:overflow-hidden">
          {/* 左侧边栏与拖拽分隔线 */}
          {sidebarOpen && (
            <>
              <SidebarNav width={sidebarWidth} />
              <SidebarResizer
                width={sidebarWidth}
                maxWidth={maxSidebarWidth}
                isResizing={isResizing}
                onPointerDown={handlePointerDown}
                onDoubleClick={handleDoubleClick}
              />
            </>
          )}

          {/* 主工作区：导航栏、命令栏、内容与预览面板、状态栏 */}
          <div className="le:flex le:min-h-0 le:min-w-0 le:flex-1 le:flex-col le:overflow-hidden">
            <NavigationBar
              addressBarRef={addressBarRef}
              searchBoxRef={searchBoxRef}
              onRestoreFocus={restoreContentFocus}
            />
            <CommandBar renderCommandBarActions={renderCommandBarActions} />

            <div className={CONTENT_STAGE_CLASS}>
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

        {/* 操作弹窗（删除确认、同名冲突、复制/移动目标目录） */}
        <ExplorerDialogs onCloseAutoFocus={focusContentImmediately} />
      </div>
    </ExplorerActiveContext.Provider>
  );
}
