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
 * 现代 Win11 23H2/24H2 风格四分区基础壳层：
 * 1. 顶部区：NavigationBar（44px）+ CommandBar（44px）
 * 2. 左侧导航栏：SidebarNav（220px）
 * 3. 主文件视图区：children 或默认占位视图
 * 4. 底部状态栏：StatusBar（28px）
 */
export function ExplorerLayout({ children }: ExplorerLayoutProps) {
  return (
    <div className="we:flex we:h-full we:w-full we:flex-col we:overflow-hidden we:select-none we:bg-[var(--we-bg-canvas)] we:text-[var(--we-text-primary)]">
      <header
        className="we:shrink-0 we:border-b we:border-[var(--we-border-divider)]"
        style={{ background: "var(--we-bg-chrome)" }}
      >
        <NavigationBar />
        <CommandBar />
      </header>

      <div className="we:flex we:min-h-0 we:flex-1 we:overflow-hidden">
        <SidebarNav />
        <main className="we-scroll we:flex we:min-w-0 we:flex-1 we:flex-col we:overflow-auto we:bg-[var(--we-bg-content)]">
          {children ?? <ContentPlaceholder />}
        </main>
      </div>

      <StatusBar />
    </div>
  );
}
