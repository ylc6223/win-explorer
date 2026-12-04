import type { ReactNode } from "react";
import { CommandBar } from "./command-bar/CommandBar";
import { ContentPlaceholder } from "./content/ContentPlaceholder";
import { NavigationBar } from "./navigation/NavigationBar";
import { SidebarNav } from "./sidebar/SidebarNav";
import { StatusBar } from "./status-bar/StatusBar";

export interface ExplorerLayoutProps {
  /** 主视图内容区插槽（P0-5 将在此接入图标视图与详情视图） */
  children?: ReactNode;
}

/**
 * 资源管理器的四分区壳层，接收主文件视图插槽。
 */
export function ExplorerLayout({ children }: ExplorerLayoutProps) {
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
        <main className="we-scroll we:flex we:min-w-0 we:flex-1 we:flex-col we:overflow-auto we:bg-we-content">
          {children ?? <ContentPlaceholder />}
        </main>
      </div>

      <StatusBar />
    </div>
  );
}
