import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { AddRegular, DismissRegular } from "@fluentui/react-icons";
import type * as React from "react";
import { WinButton } from "./WinButton";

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

export interface WinWindowFrameProps extends Omit<React.ComponentPropsWithoutRef<"div">, "title"> {
  /** 窗口标题（未传入 tabs 时显示在标题栏左侧；传入 tabs 时可作为无障碍标签兜底） */
  title?: React.ReactNode;
  /** 窗口图标（未传入 tabs 时显示在标题栏左侧） */
  icon?: React.ReactNode;
  /** 顶部标签页列表；传入非空数组时启用 Windows 11 24H2 标签栏样式 */
  tabs?: readonly WinWindowTabItem[];
  /** 当前激活标签 ID（不传时默认激活首项） */
  activeTabId?: string;
  /** 切换标签回调 */
  onTabChange?: (tabId: string) => void;
  /** 点击标签关闭按钮回调 */
  onTabClose?: (tabId: string) => void;
  /** 点击新建标签“+”按钮回调 */
  onTabAdd?: () => void;
  /** 是否显示新建标签按钮（默认在提供 onTabAdd 时显示） */
  showAddTab?: boolean;
  /** 是否显示右侧窗口控制按钮（最小化 / 最大化 / 关闭），默认 true */
  showCaptionButtons?: boolean;
  /** 是否处于最大化状态（切换最大化/还原字形并收起外框圆角与投影） */
  maximized?: boolean;
  /** 点击最小化按钮回调 */
  onMinimize?: () => void;
  /** 点击最大化/还原按钮回调 */
  onMaximizeToggle?: () => void;
  /** 点击关闭窗口按钮回调 */
  onClose?: () => void;
  /** 标题栏/标签栏右侧、窗口控制按钮左侧的附加插槽 */
  titleBarExtra?: React.ReactNode;
  /** 显式主题预设（传入时成为独立主题容器；未传时继承外层 .we-root） */
  theme?: "win11-light" | "win11-dark";
  /** 显式材质预设 */
  material?: "mica" | "solid";
  /** 是否展示桌面窗口的 8px 圆角、外边框与立体投影（平铺或对比对齐时可关闭），默认 true */
  elevated?: boolean;
  /** 窗口主体内容 */
  children?: React.ReactNode;
}

/** Windows 11 标题栏 10×1 极细最小化字形（对齐实测 captionGlyphs） */
function MinimizeGlyph() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
      <path d="M0 5.5H10" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

/** Windows 11 标题栏 10×10 极细最大化字形 */
function MaximizeGlyph() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
      <rect x="0.5" y="0.5" width="9" height="9" rx="1" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

/** Windows 11 标题栏 10×10 极细还原双框字形 */
function RestoreGlyph() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
      <rect x="0.5" y="2.5" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1" />
      <path
        d="M2.5 2.5V1.5C2.5 0.9477 2.9477 0.5 3.5 0.5H8.5C9.0523 0.5 9.5 0.9477 9.5 1.5V6.5C9.5 7.0523 9.0523 7.5 8.5 7.5H7.5"
        stroke="currentColor"
        strokeWidth="1"
      />
    </svg>
  );
}

/** Windows 11 标题栏 10×10 极细关闭叉号字形 */
function CloseGlyph() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
      <path d="M0.75 0.75L9.25 9.25M9.25 0.75L0.75 9.25" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

/**
 * Windows 11 风格桌面窗口外壳容器（基于只读 shadcn Tabs 基础组件与 WinButton 组合封装）。
 *
 * - 通用 UI Kit 控件，不耦合任何具体业务；支持单标题栏模式与 Windows 11 24H2 多标签栏模式
 * - 几何高度（40px 标签栏 / 32px 标签 / 32×24 关闭与新建按钮 / 46px 窗口三键）对齐 Windows 11 实测基准
 */
export function WinWindowFrame({
  title,
  icon,
  tabs,
  activeTabId,
  onTabChange,
  onTabClose,
  onTabAdd,
  showAddTab,
  showCaptionButtons = true,
  maximized = false,
  onMinimize,
  onMaximizeToggle,
  onClose,
  titleBarExtra,
  theme,
  material,
  elevated = true,
  className,
  children,
  ...props
}: WinWindowFrameProps) {
  const hasTabs = Boolean(tabs && tabs.length > 0);
  const resolvedActiveTabId = hasTabs
    ? (tabs?.find((tab) => tab.id === activeTabId)?.id ?? tabs?.[0]?.id ?? "")
    : "";
  const shouldShowAddTab = showAddTab ?? Boolean(onTabAdd);
  const isStandaloneRoot = theme !== undefined || material !== undefined;
  const showWindowElevation = elevated && !maximized;

  return (
    <div
      data-slot="win-window-frame"
      data-theme={theme}
      data-material={material}
      data-maximized={maximized ? "true" : undefined}
      className={cn(
        isStandaloneRoot && "we-root",
        "we:flex we:h-full we:w-full we:flex-col we:overflow-hidden we:bg-we-canvas we:text-we-primary",
        showWindowElevation &&
          "we:rounded-we-overlay we:border we:border-we-window-border we:shadow-we-dialog",
        className
      )}
      {...props}
    >
      {/* 顶部系统标题栏 / 标签栏（40px，贴合 Windows 11 24H2 实测高度） */}
      <div
        data-slot="win-window-titlebar"
        className="we:flex we:h-[40px] we:shrink-0 we:select-none we:items-stretch we:justify-between"
        style={{ background: "var(--we-window-chrome-bg)" }}
      >
        {hasTabs && tabs ? (
          <div className="we:flex we:min-w-0 we:flex-1 we:items-end we:pt-2 we:ps-2">
            <Tabs
              value={resolvedActiveTabId}
              onValueChange={onTabChange}
              className="we:min-w-0 we:flex-1 we:gap-0"
            >
              <TabsList
                variant="line"
                aria-label={typeof title === "string" ? `${title}标签栏` : "窗口标签栏"}
                className="we:flex we:h-8 we:w-full we:min-w-0 we:items-end we:justify-start we:gap-0 we:rounded-none we:bg-transparent we:p-0"
              >
                {tabs.map((tab, index) => {
                  const isActive = tab.id === resolvedActiveTabId;
                  const nextTab = tabs[index + 1];
                  const nextIsActive = nextTab?.id === resolvedActiveTabId;
                  const canClose = tab.closable ?? Boolean(onTabClose);
                  const showDivider = index < tabs.length - 1 && !isActive && !nextIsActive;

                  return (
                    <div
                      key={tab.id}
                      data-slot="win-window-tab"
                      data-state={isActive ? "active" : "inactive"}
                      className={cn(
                        "we:group/tab we:relative we:flex we:h-8 we:min-w-[88px] we:max-w-[240px] we:flex-1 we:items-center we:transition-colors we:duration-150",
                        isActive
                          ? "we:z-10 we:rounded-t-we-overlay we:border-x we:border-t we:border-we-border-control we:bg-we-window-tab-active we:text-we-primary"
                          : "we:mb-1 we:h-7 we:rounded-we-control we:text-we-secondary we:hover:bg-we-window-tab-hover we:hover:text-we-primary"
                      )}
                    >
                      <TabsTrigger
                        value={tab.id}
                        title={tab.title}
                        className={cn(
                          "we-focus-ring we:flex we:h-full we:min-w-0 we:flex-1 we:cursor-default we:items-center we:justify-start we:gap-2.5 we:rounded-none we:border-0 we:bg-transparent we:py-0 we:ps-3 we:text-(length:--we-font-caption) we:font-normal we:text-inherit we:shadow-none we:after:hidden we:focus-visible:ring-0 we:focus-visible:border-transparent we:data-[state=active]:bg-transparent we:data-[state=active]:text-we-primary we:dark:data-[state=active]:bg-transparent we:dark:data-[state=active]:border-transparent",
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

                {shouldShowAddTab && (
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
        ) : (
          <div className="we:flex we:min-w-0 we:flex-1 we:items-center we:gap-2.5 we:px-3.5">
            {icon && (
              <span className="we:flex we:size-4 we:shrink-0 we:items-center we:justify-center">
                {icon}
              </span>
            )}
            {title && (
              <span className="we:truncate we:text-(length:--we-font-caption) we:font-normal we:text-we-primary">
                {title}
              </span>
            )}
          </div>
        )}

        <div className="we:flex we:shrink-0 we:items-stretch">
          {titleBarExtra && <div className="we:flex we:items-center we:px-2">{titleBarExtra}</div>}

          {showCaptionButtons && (
            <div className="we:flex we:h-8 we:items-stretch">
              <WinButton
                variant="subtle"
                size="icon"
                aria-label="最小化"
                title="最小化"
                onClick={onMinimize}
                className="we:h-8 we:w-[46px] we:rounded-none we:text-we-primary"
              >
                <MinimizeGlyph />
              </WinButton>
              <WinButton
                variant="subtle"
                size="icon"
                aria-label={maximized ? "向下还原" : "最大化"}
                title={maximized ? "向下还原" : "最大化"}
                onClick={onMaximizeToggle}
                className="we:h-8 we:w-[46px] we:rounded-none we:text-we-primary"
              >
                {maximized ? <RestoreGlyph /> : <MaximizeGlyph />}
              </WinButton>
              <WinButton
                variant="subtle"
                size="icon"
                aria-label="关闭"
                title="关闭"
                onClick={onClose}
                className="we:h-8 we:w-[46px] we:rounded-none we:text-we-primary we:hover:bg-[#c42b1c] we:hover:text-white we:active:bg-[#b32619] we:active:text-white we:dark:hover:bg-[#c42b1c] we:dark:hover:text-white"
              >
                <CloseGlyph />
              </WinButton>
            </div>
          )}
        </div>
      </div>

      {/* 窗口主体内容插槽 */}
      <div className="we:flex we:min-h-0 we:min-w-0 we:flex-1 we:flex-col we:overflow-hidden">
        {children}
      </div>
    </div>
  );
}
