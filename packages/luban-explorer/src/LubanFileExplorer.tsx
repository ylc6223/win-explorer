import { LubanPortalProvider, cn } from "@win-explorer/ui/luban";
import { useState } from "react";
import { LubanExplorerLayout } from "./components/LubanExplorerLayout";
import { FinderProvider } from "./context";
import { useIsInsideLubanWindow } from "./context/LubanWindowContext";
import type { LubanFileExplorerProps } from "./types";

/**
 * LUBAN 风格 Web 文件管理器组件（独立包 `@win-explorer/luban-explorer`）。
 * 专注文件管理本体；若需要独立桌面窗口标题栏与圆角壳风格，外层包裹 `<LubanWindow />` 即可自动切换。
 */
export function LubanFileExplorer({
  adapter,
  lubanAdapter,
  initialPath = "/",
  defaultSidebarOpen,
  defaultPreviewOpen = false,
  defaultShowHidden = false,
  viewMode,
  defaultViewMode = "large-icons",
  onViewModeChange,
  renderCommandBarActions,
  onOpenFile,
  onSelectionChange,
  onNavigate,
  onError,
  className,
}: LubanFileExplorerProps) {
  // 通过回调 ref 记录根节点，确保首帧挂载后 Portal 浮层也能落在 `.le-root` 作用域内
  const [portalContainer, setPortalContainer] = useState<HTMLDivElement | null>(null);
  const isInsideWindow = useIsInsideLubanWindow();

  return (
    <div
      ref={setPortalContainer}
      data-theme="luban-light"
      data-layout-mode={isInsideWindow ? "window" : "embedded"}
      className={cn(
        "le-root le-explorer le:relative le:flex le:h-full le:min-h-0 le:w-full le:flex-1 le:flex-col le:overflow-hidden le:bg-luban-panel le:text-luban-primary",
        className
      )}
    >
      <LubanPortalProvider container={portalContainer} theme="luban-light">
        <FinderProvider
          adapter={adapter}
          lubanAdapter={lubanAdapter}
          initialPath={initialPath}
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
          <LubanExplorerLayout renderCommandBarActions={renderCommandBarActions} />
        </FinderProvider>
      </LubanPortalProvider>
    </div>
  );
}
