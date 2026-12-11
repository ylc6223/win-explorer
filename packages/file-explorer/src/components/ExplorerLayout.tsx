import { WinToastViewport, cn } from "@win-explorer/ui";
import { type ReactNode, useCallback, useRef } from "react";
import { useExplorerOperations } from "../context/ExplorerOperationsContext";
import { ExplorerActiveContext, useExplorerActive } from "../hooks/useExplorerActive";
import { CommandBar } from "./command-bar/CommandBar";
import { ExplorerContent } from "./content/ExplorerContent";
import { ConflictResolutionDialog } from "./dialogs/ConflictResolutionDialog";
import { DeleteConfirmDialog } from "./dialogs/DeleteConfirmDialog";
import { NavigationBar } from "./navigation/NavigationBar";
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
  const hasCustomChildren = children !== undefined;
  const {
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
        className="we:relative we:flex we:h-full we:w-full we:flex-col we:overflow-hidden we:select-none we:bg-we-canvas we:text-we-primary"
      >
        <header
          className="we:shrink-0 we:border-b we:border-we-border-divider"
          style={{ background: "var(--we-bg-chrome)" }}
        >
          <NavigationBar />
          <CommandBar />
        </header>

        <div className="we:flex we:min-h-0 we:flex-1 we:overflow-hidden">
          <SidebarNav />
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
