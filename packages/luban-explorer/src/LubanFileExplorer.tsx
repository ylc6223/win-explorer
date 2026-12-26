import { LubanPortalProvider, cn } from "@win-explorer/ui/luban";
import { useState } from "react";
import type { LubanFileExplorerProps } from "./types";

/**
 * LUBAN 风格 Web 文件管理器组件（独立包 `@win-explorer/luban-explorer`）。
 * 通用主题与基础控件来自 `@win-explorer/ui/luban`；第二批起接入双模式布局与完整浏览能力。
 */
export function LubanFileExplorer({
  title = "文件管理",
  layoutMode = "window",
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
        "le-root le-explorer le:relative le:flex le:h-full le:w-full le:flex-col le:overflow-hidden le:bg-luban-window le:text-luban-primary",
        className
      )}
    >
      <LubanPortalProvider container={portalContainer} theme="luban-light">
        <div className="le:flex le:flex-1 le:items-center le:justify-center le:p-6 le:text-luban-secondary">
          <span className="le-text-body">{title}（LUBAN 骨架已就绪）</span>
        </div>
      </LubanPortalProvider>
    </div>
  );
}
