import { cn } from "@/lib/utils";
import { WindowCaptionButtons } from "./WindowCaptionButtons";
import { WindowTabBar } from "./WindowTabBar";
import type { WinWindowFrameProps } from "./types";

/**
 * Windows 11 风格桌面窗口外壳容器（组合标签栏、系统窗口控制三键与主体内容插槽）。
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
          {titleBarExtra && <div className="we:flex we:items-center we:px-2">{titleBarExtra}</div>}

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

      {/* 窗口主体内容插槽 */}
      <div className="we:flex we:min-h-0 we:min-w-0 we:flex-1 we:flex-col we:overflow-hidden">
        {children}
      </div>
    </div>
  );
}
