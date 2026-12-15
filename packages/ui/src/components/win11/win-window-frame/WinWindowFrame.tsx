import { useThemeTransitionGuard } from "@/hooks/use-theme-transition-guard";
import type { WindowResizeHandler } from "@/hooks/use-window-resize";
import { cn } from "@/lib/utils";
import { LazyMotion, MotionConfig, domAnimation, m } from "motion/react";
import * as React from "react";
import { WindowCaptionButtons } from "./WindowCaptionButtons";
import { WindowResizeHandles } from "./WindowResizeHandles";
import { type WinWindowTabItem, WindowTabBar } from "./WindowTabBar";
import { useWindowMinimizeMotion } from "./useWindowMinimizeMotion";

const INTERACTIVE_TITLEBAR_SELECTOR =
  'button, [role="button"], [role="tab"], [data-slot="win-window-tab"], a, input, textarea, select, [contenteditable="true"], [data-no-drag]';

function isInteractiveTitleBarTarget(target: EventTarget | null, titleBar: HTMLElement): boolean {
  if (!(target instanceof Element)) {
    return false;
  }
  const interactive = target.closest(INTERACTIVE_TITLEBAR_SELECTOR);
  return interactive !== null && titleBar.contains(interactive);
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
  /** 是否处于最小化状态（向目标落点缩放淡出并保留内部状态） */
  minimized?: boolean;
  /** 最小化收起的目标落点元素（如任务栏图标）；未传时默认向窗口下方收起 */
  minimizeTargetRef?: React.RefObject<HTMLElement | null>;
  /** 点击最小化按钮回调 */
  onMinimize?: () => void;
  /** 点击最大化/还原按钮回调 */
  onMaximizeToggle?: () => void;
  /** 点击关闭窗口按钮回调 */
  onClose?: () => void;
  /** 标题栏空白区指针按下回调（自动过滤页签、按钮与交互控件，适合配合 useWindowDrag 实现拖动） */
  onTitleBarPointerDown?: (event: React.PointerEvent<HTMLDivElement>) => void;
  /** 传入后启用四边和四角的拉伸感应区，最大化时自动隐藏。 */
  onResizePointerDown?: WindowResizeHandler;
  /** 标题栏空白区双击回调（自动过滤页签、按钮与交互控件，适合绑定最大化/还原） */
  onTitleBarDoubleClick?: (event: React.MouseEvent<HTMLDivElement>) => void;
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

/**
 * Windows 11 风格桌面窗口外壳容器（组合标签栏、系统窗口控制三键与主体内容插槽）。
 *
 * - 通用 UI Kit 控件，不耦合任何具体业务；支持单标题栏模式与 Windows 11 24H2 多标签栏模式
 * - 几何高度（40px 标签栏 / 32px 标签 / 32×24 关闭与新建按钮 / 46px 窗口三键）对齐 Windows 11 实测基准
 */
export const WinWindowFrame = React.forwardRef<HTMLDivElement, WinWindowFrameProps>(
  function WinWindowFrame(
    {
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
      minimized = false,
      minimizeTargetRef,
      onMinimize,
      onMaximizeToggle,
      onClose,
      onTitleBarPointerDown,
      onResizePointerDown,
      onTitleBarDoubleClick,
      titleBarExtra,
      theme,
      material,
      elevated = true,
      className,
      children,
      ...props
    },
    ref
  ) {
    const internalRef = React.useRef<HTMLDivElement | null>(null);
    const setFrameRef = React.useCallback(
      (node: HTMLDivElement | null) => {
        internalRef.current = node;
        if (typeof ref === "function") {
          ref(node);
        } else if (ref) {
          ref.current = node;
        }
      },
      [ref]
    );

    useThemeTransitionGuard(internalRef, theme, material);

    const { animate, transition, isHiddenAfterMinimize, handleAnimationComplete } =
      useWindowMinimizeMotion({
        frameRef: internalRef,
        minimized,
        targetRef: minimizeTargetRef,
      });

    const hasTabs = Boolean(tabs && tabs.length > 0);
    const resolvedActiveTabId = hasTabs
      ? (tabs?.find((tab) => tab.id === activeTabId)?.id ?? tabs?.[0]?.id ?? "")
      : "";
    const shouldShowAddTab = showAddTab ?? Boolean(onTabAdd);
    const isStandaloneRoot = theme !== undefined || material !== undefined;
    const showWindowElevation = elevated && !maximized;
    const resizable = onResizePointerDown && !maximized && !minimized;

    const handleTitleBarPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
      if (!onTitleBarPointerDown) {
        return;
      }
      if (isInteractiveTitleBarTarget(event.target, event.currentTarget)) {
        return;
      }
      onTitleBarPointerDown(event);
    };

    const handleTitleBarDoubleClick = (event: React.MouseEvent<HTMLDivElement>) => {
      if (!onTitleBarDoubleClick) {
        return;
      }
      if (isInteractiveTitleBarTarget(event.target, event.currentTarget)) {
        return;
      }
      onTitleBarDoubleClick(event);
    };

    return (
      <div
        ref={setFrameRef}
        data-slot="win-window-frame"
        data-theme={theme}
        data-material={material}
        data-maximized={maximized ? "true" : undefined}
        data-minimized={minimized ? "true" : undefined}
        aria-hidden={minimized || undefined}
        inert={minimized || undefined}
        className={cn(
          isStandaloneRoot && "we-root we:bg-transparent!",
          "we:flex we:h-full we:w-full we:flex-col",
          minimized && "we:pointer-events-none",
          className
        )}
        {...props}
      >
        <MotionConfig reducedMotion="user">
          <LazyMotion features={domAnimation}>
            <m.div
              data-slot="win-window-surface"
              initial={false}
              animate={animate}
              transition={transition}
              onAnimationComplete={handleAnimationComplete}
              style={{
                visibility: isHiddenAfterMinimize ? "hidden" : "visible",
                willChange: minimized ? "transform, opacity" : undefined,
              }}
              className={cn(
                resizable && "we:relative",
                "we:flex we:h-full we:w-full we:flex-col we:overflow-hidden we:bg-we-canvas we:text-we-primary",
                showWindowElevation &&
                  "we:rounded-we-overlay we:border we:border-we-window-border we:shadow-we-dialog"
              )}
            >
              {/* 顶部系统标题栏 / 标签栏（40px，贴合 Windows 11 24H2 实测高度） */}
              <div
                data-slot="win-window-titlebar"
                onPointerDown={onTitleBarPointerDown ? handleTitleBarPointerDown : undefined}
                onDoubleClick={onTitleBarDoubleClick ? handleTitleBarDoubleClick : undefined}
                className={cn(
                  "we:flex we:h-[40px] we:shrink-0 we:select-none we:items-stretch we:justify-between",
                  onTitleBarPointerDown && "we:touch-none"
                )}
                style={{ background: "var(--we-window-chrome-bg)" }}
              >
                {hasTabs && tabs ? (
                  <WindowTabBar
                    tabs={tabs}
                    activeTabId={resolvedActiveTabId}
                    ariaLabel={typeof title === "string" ? `${title}标签栏` : "窗口标签栏"}
                    showAddTab={shouldShowAddTab}
                    onTabChange={onTabChange}
                    onTabClose={onTabClose}
                    onTabAdd={onTabAdd}
                  />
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
                  {titleBarExtra && (
                    <div className="we:flex we:items-center we:px-2">{titleBarExtra}</div>
                  )}

                  {showCaptionButtons && (
                    <WindowCaptionButtons
                      maximized={maximized}
                      onMinimize={onMinimize}
                      onMaximizeToggle={onMaximizeToggle}
                      onClose={onClose}
                    />
                  )}
                </div>
              </div>

              {/* 将内容的层级限制在主体内，避免固定表头等元素挡住边缘感应区。 */}
              <div
                className={cn(
                  "we:flex we:min-h-0 we:min-w-0 we:flex-1 we:flex-col we:overflow-hidden",
                  resizable && "we:isolate"
                )}
              >
                {children}
              </div>
              {resizable && <WindowResizeHandles onResizePointerDown={onResizePointerDown} />}
            </m.div>
          </LazyMotion>
        </MotionConfig>
      </div>
    );
  }
);

WinWindowFrame.displayName = "WinWindowFrame";
