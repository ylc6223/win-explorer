import type { FileItem, FinderStoreOptions } from "@win-explorer/core";
import type { ReactNode } from "react";
import {
  ExplorerErrorProvider,
  type LubanFileExplorerErrorHandler,
  useReportError,
} from "../errors/ExplorerErrorContext";
import type { LubanFileSystemAdapter, LubanViewMode } from "../types";
import { ExplorerEventsProvider } from "./ExplorerEventsContext";
import { ExplorerOperationsProvider } from "./ExplorerOperationsContext";
import { ExplorerToastProvider } from "./ExplorerToastContext";
import { ExplorerViewProvider } from "./ExplorerViewContext";
import { FinderStoreProvider } from "./FinderStoreContext";

export interface FinderProviderProps {
  adapter: LubanFileSystemAdapter;
  initialPath?: string;
  defaultSidebarOpen?: boolean;
  defaultPreviewOpen?: boolean;
  defaultViewMode?: LubanViewMode;
  onViewModeChange?: (mode: LubanViewMode) => void;
  onOpenFile?: (item: FileItem) => void;
  onSelectionChange?: (items: FileItem[]) => void;
  onNavigate?: (path: string) => void;
  onError?: LubanFileExplorerErrorHandler;
  children: ReactNode;
}

function StoreWithErrorBridge({
  adapter,
  initialPath,
  children,
}: Pick<FinderProviderProps, "adapter" | "initialPath" | "children">) {
  const reportError = useReportError();
  const handleStoreError: FinderStoreOptions["onError"] = (error, context) => {
    reportError(error, context);
  };

  return (
    <FinderStoreProvider adapter={adapter} initialPath={initialPath} onError={handleStoreError}>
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
  initialPath = "/",
  defaultSidebarOpen,
  defaultPreviewOpen = false,
  defaultViewMode = "large-icons",
  onViewModeChange,
  onOpenFile,
  onSelectionChange,
  onNavigate,
  onError,
  children,
}: FinderProviderProps) {
  return (
    <ExplorerToastProvider>
      <ExplorerErrorProvider onError={onError}>
        <StoreWithErrorBridge adapter={adapter} initialPath={initialPath}>
          <ExplorerViewProvider
            lubanAdapter={adapter}
            defaultSidebarOpen={defaultSidebarOpen}
            defaultPreviewOpen={defaultPreviewOpen}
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
