import { cn } from "@win-explorer/ui";
import type { ReactNode } from "react";
import { CommandBar } from "./command-bar/CommandBar";
import { ExplorerContent } from "./content/ExplorerContent";
import { NavigationBar } from "./navigation/NavigationBar";
import { SidebarNav } from "./sidebar/SidebarNav";
import { StatusBar } from "./status-bar/StatusBar";

export interface ExplorerLayoutProps {
  /** 主视图内容区插槽；未传入时默认渲染内置 ExplorerContent */
  children?: ReactNode;
}

/**
 * 资源管理器的四分区壳层，未传自定义插槽时渲染内置主文件视图。
 */
export function ExplorerLayout({ children }: ExplorerLayoutProps) {
  const hasCustomChildren = children !== undefined;

  return (
    <div className="we:flex we:h-full we:w-full we:flex-col we:overflow-hidden we:select-none we:bg-we-canvas we:text-we-primary">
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
    </div>
  );
}
