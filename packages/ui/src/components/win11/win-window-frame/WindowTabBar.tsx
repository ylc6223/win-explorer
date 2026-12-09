import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { AddRegular, DismissRegular } from "@fluentui/react-icons";
import type * as React from "react";
import { WinButton } from "../WinButton";

export interface WinWindowTabItem {
  /** 标签唯一标识 */
  id: string;
  /** 标签展示标题 */
  title: string;
  /** 左侧自定义图标（推荐 16px） */
  icon?: React.ReactNode;
  /** 是否允许关闭（未设置时，若容器提供 onTabClose 则默认可关闭） */
  closable?: boolean;
}

export interface WindowTabBarProps {
  /** 标签页列表 */
  tabs: readonly WinWindowTabItem[];
  /** 当前激活标签 ID */
  activeTabId: string;
  /** 标签栏无障碍名称 */
  ariaLabel: string;
  /** 是否显示新建标签“+”按钮 */
  showAddTab: boolean;
  /** 切换标签回调 */
  onTabChange?: (tabId: string) => void;
  /** 点击关闭标签回调 */
  onTabClose?: (tabId: string) => void;
  /** 点击新建标签回调 */
  onTabAdd?: () => void;
}

/**
 * Windows 11 24H2 风格顶部多标签栏（基于只读 shadcn Tabs 基础组件与 WinButton 组合）。
 */
export function WindowTabBar({
  tabs,
  activeTabId,
  ariaLabel,
  showAddTab,
  onTabChange,
  onTabClose,
  onTabAdd,
}: WindowTabBarProps) {
  return (
    <div className="we:flex we:min-w-0 we:flex-1 we:items-end we:pt-2 we:ps-2">
      <Tabs
        value={activeTabId}
        onValueChange={onTabChange}
        className="we:min-w-0 we:flex-1 we:gap-0"
      >
        <TabsList
          variant="line"
          aria-label={ariaLabel}
          className="we:flex we:h-8 we:w-full we:min-w-0 we:items-end we:justify-start we:gap-0 we:rounded-none we:bg-transparent we:p-0"
        >
          {tabs.map((tab, index) => {
            const isActive = tab.id === activeTabId;
            const nextTab = tabs[index + 1];
            const nextIsActive = nextTab?.id === activeTabId;
            const canClose = tab.closable ?? Boolean(onTabClose);
            const showDivider = index < tabs.length - 1 && !isActive && !nextIsActive;

            return (
              <div
                key={tab.id}
                data-slot="win-window-tab"
                data-state={isActive ? "active" : "inactive"}
                className={cn(
                  "we:group/tab we:relative we:flex we:h-8 we:min-w-[88px] we:max-w-[240px] we:flex-1 we:items-center we:border-we-border-control we:transition-[background-color,color] we:duration-150 we:has-[[data-slot=tabs-trigger]:focus-visible]:outline-2 we:has-[[data-slot=tabs-trigger]:focus-visible]:outline-solid we:has-[[data-slot=tabs-trigger]:focus-visible]:outline-(--we-focus-outer) we:has-[[data-slot=tabs-trigger]:focus-visible]:-outline-offset-2",
                  isActive
                    ? "we:z-10 we:rounded-t-we-overlay we:border-x we:border-t we:bg-we-window-tab-active we:text-we-primary"
                    : "we:mb-1 we:h-7 we:rounded-we-control we:text-we-secondary we:hover:bg-we-window-tab-hover we:hover:text-we-primary"
                )}
              >
                <TabsTrigger
                  value={tab.id}
                  title={tab.title}
                  className={cn(
                    "we:flex we:h-full we:min-w-0 we:flex-1 we:cursor-default we:items-center we:justify-start we:gap-2.5 we:rounded-none we:border-0 we:bg-transparent we:py-0 we:ps-3 we:text-(length:--we-font-caption) we:font-normal we:text-inherit we:shadow-none we:outline-none we:transition-none we:after:hidden we:focus-visible:border-transparent we:focus-visible:ring-0 we:focus-visible:outline-none we:data-[state=active]:bg-transparent we:data-[state=active]:text-we-primary we:dark:data-[state=active]:bg-transparent we:dark:data-[state=active]:border-transparent",
                    canClose ? "we:pe-1" : "we:pe-3"
                  )}
                >
                  {tab.icon && (
                    <span className="we:flex we:size-4 we:shrink-0 we:items-center we:justify-center">
                      {tab.icon}
                    </span>
                  )}
                  <span className="we:truncate">{tab.title}</span>
                </TabsTrigger>

                {canClose && (
                  <WinButton
                    size="icon-xs"
                    variant="subtle"
                    aria-label={`关闭 ${tab.title}`}
                    title="关闭标签页"
                    onClick={(event) => {
                      event.stopPropagation();
                      onTabClose?.(tab.id);
                    }}
                    className="we:me-1 we:h-6 we:w-8 we:shrink-0 we:text-we-secondary we:hover:text-we-primary"
                  >
                    <DismissRegular className="we:size-3" />
                  </WinButton>
                )}

                {showDivider && (
                  <span
                    aria-hidden="true"
                    className="we:pointer-events-none we:absolute we:top-1/2 we:right-0 we:h-4 we:w-px we:-translate-y-1/2 we:bg-we-border-divider we:group-hover/tab:opacity-0"
                  />
                )}
              </div>
            );
          })}

          {showAddTab && (
            <WinButton
              size="icon-xs"
              variant="subtle"
              aria-label="新建标签页"
              title="新建标签页"
              onClick={onTabAdd}
              className="we:ms-1 we:mb-1 we:h-6 we:w-8 we:shrink-0 we:text-we-primary"
            >
              <AddRegular className="we:size-3.5" />
            </WinButton>
          )}
        </TabsList>
      </Tabs>
    </div>
  );
}
