import { LubanPortalProvider, cn } from "@win-explorer/ui/luban";
import { useState } from "react";
import { LubanExplorerLayout } from "./components/LubanExplorerLayout";
import { FinderProvider } from "./context";
import type { LubanFileExplorerProps } from "./types";

/**
 * LUBAN 风格 Web 文件管理器组件（独立包 `@win-explorer/luban-explorer`）。
 * 通用主题与基础控件来自 `@win-explorer/ui/luban`，核心目录状态与操作引擎来自 `@win-explorer/core`。
 */
export function LubanFileExplorer({
  adapter,
  lubanAdapter,
  initialPath = "/",
  title = "文件管理",
  layoutMode = "window",
  defaultSidebarOpen,
  defaultPreviewOpen = false,
  defaultShowHidden = false,
  viewMode,
  defaultViewMode = "large-icons",
  onViewModeChange,
  primaryAction,
  onWindowMinimize,
  onWindowMaximize,
  onWindowClose,
  onOpenFile,
  onSelectionChange,
  onNavigate,
  onError,
  className,
}: LubanFileExplorerProps) {
  // 通过回调 ref 记录根节点，确保首帧挂载后 Portal 浮层也能落在 `.le-root` 作用域内
  const [portalContainer, setPortalContainer] = useState<HTMLDivElement | null>(null);

  return (
    <div
      ref={setPortalContainer}
      data-theme="luban-light"
      data-layout-mode={layoutMode}
      className={cn(
        "le-root le-explorer le:relative le:flex le:h-full le:w-full le:flex-col le:overflow-hidden le:bg-luban-panel le:text-luban-primary",
        className
      )}
    >
      <LubanPortalProvider container={portalContainer} theme="luban-light">
        <FinderProvider
          adapter={adapter}
          lubanAdapter={lubanAdapter}
          initialPath={initialPath}
          layoutMode={layoutMode}
          defaultSidebarOpen={defaultSidebarOpen}
          defaultPreviewOpen={defaultPreviewOpen}
          defaultShowHidden={defaultShowHidden}
          viewMode={viewMode}
          defaultViewMode={defaultViewMode}
          onViewModeChange={onViewModeChange}
          onOpenFile={onOpenFile}
          onSelectionChange={onSelectionChange}
          onNavigate={onNavigate}
          onError={onError}
        >
          <LubanExplorerLayout
            title={title}
            primaryAction={primaryAction}
            onWindowMinimize={onWindowMinimize}
            onWindowMaximize={onWindowMaximize}
            onWindowClose={onWindowClose}
          />
        </FinderProvider>
      </LubanPortalProvider>
    </div>
  );
}
