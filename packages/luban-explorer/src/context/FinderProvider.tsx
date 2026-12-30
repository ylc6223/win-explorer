import type {
  FileItem,
  FileSystemAdapter,
  FinderStoreOptions,
  SelectionMode,
} from "@win-explorer/core";
import type { ReactNode } from "react";
import {
  ExplorerErrorProvider,
  type LubanFileExplorerErrorHandler,
  useReportError,
} from "../errors/ExplorerErrorContext";
import type { LubanExplorerAdapter, LubanLayoutMode, LubanViewMode } from "../types";
import { ExplorerEventsProvider } from "./ExplorerEventsContext";
import { ExplorerOperationsProvider } from "./ExplorerOperationsContext";
import { ExplorerToastProvider } from "./ExplorerToastContext";
import { ExplorerViewProvider } from "./ExplorerViewContext";
import { FinderStoreProvider } from "./FinderStoreContext";

export interface FinderProviderProps {
  adapter: FileSystemAdapter;
  lubanAdapter?: LubanExplorerAdapter;
  initialPath?: string;
  layoutMode?: LubanLayoutMode;
  defaultSidebarOpen?: boolean;
  defaultPreviewOpen?: boolean;
  defaultShowHidden?: boolean;
  viewMode?: LubanViewMode;
  defaultViewMode?: LubanViewMode;
  onViewModeChange?: (mode: LubanViewMode) => void;
  onOpenFile?: (item: FileItem) => void;
  onSelectionChange?: (items: FileItem[]) => void;
  onNavigate?: (path: string) => void;
  onError?: LubanFileExplorerErrorHandler;
  selectionMode?: SelectionMode;
  children: ReactNode;
}

function StoreWithErrorBridge({
  adapter,
  initialPath,
  defaultShowHidden,
  selectionMode,
  children,
}: Pick<
  FinderProviderProps,
  "adapter" | "initialPath" | "defaultShowHidden" | "selectionMode" | "children"
>) {
  const reportError = useReportError();
  const handleStoreError: FinderStoreOptions["onError"] = (error, context) => {
    reportError(error, context);
  };

  return (
    <FinderStoreProvider
      adapter={adapter}
      initialPath={initialPath}
      defaultShowHidden={defaultShowHidden}
      selectionMode={selectionMode}
      onError={handleStoreError}
    >
      {children}
    </FinderStoreProvider>
  );
}

/**
 * 单个 LUBAN 文件管理器实例的统一上下文入口。
 * 嵌套顺序：Toast → Error → Store → View → Events → Operations
 */
export function FinderProvider({
  adapter,
  lubanAdapter,
  initialPath = "/",
  layoutMode = "window",
  defaultSidebarOpen,
  defaultPreviewOpen = false,
  defaultShowHidden = false,
  viewMode,
  defaultViewMode = "large-icons",
  onViewModeChange,
  onOpenFile,
  onSelectionChange,
  onNavigate,
  onError,
  selectionMode,
  children,
}: FinderProviderProps) {
  return (
    <ExplorerToastProvider>
      <ExplorerErrorProvider onError={onError}>
        <StoreWithErrorBridge
          adapter={adapter}
          initialPath={initialPath}
          defaultShowHidden={defaultShowHidden}
          selectionMode={selectionMode}
        >
          <ExplorerViewProvider
            lubanAdapter={lubanAdapter}
            layoutMode={layoutMode}
            defaultSidebarOpen={defaultSidebarOpen}
            defaultPreviewOpen={defaultPreviewOpen}
            viewMode={viewMode}
            defaultViewMode={defaultViewMode}
            onViewModeChange={onViewModeChange}
          >
            <ExplorerEventsProvider
              onOpenFile={onOpenFile}
              onSelectionChange={onSelectionChange}
              onNavigate={onNavigate}
            >
              <ExplorerOperationsProvider>{children}</ExplorerOperationsProvider>
            </ExplorerEventsProvider>
          </ExplorerViewProvider>
        </StoreWithErrorBridge>
      </ExplorerErrorProvider>
    </ExplorerToastProvider>
  );
}
