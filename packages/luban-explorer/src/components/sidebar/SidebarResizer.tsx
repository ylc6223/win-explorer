import { cn } from "@win-explorer/ui/luban";
import type { PointerEvent } from "react";
import { DEFAULT_SIDEBAR_WIDTH, MIN_SIDEBAR_WIDTH } from "../../hooks/useSidebarResize";

export interface SidebarResizerProps {
  /** 当前侧边栏宽度（px）；未自定义时回退到默认宽度 */
  width: number | undefined;
  /** 允许拖拽的最大宽度（px） */
  maxWidth: number;
  /** 是否正在拖拽中 */
  isResizing: boolean;
  /** 按下开始拖拽 */
  onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  /** 双击恢复默认宽度 */
  onDoubleClick: () => void;
}

/**
 * 侧边栏右侧的可拖拽分隔线。
 * 按 WAI-ARIA Window Splitter 规范保留垂直 separator 语义与当前宽度信息。
 */
export function SidebarResizer({
  width,
  maxWidth,
  isResizing,
  onPointerDown,
  onDoubleClick,
}: SidebarResizerProps) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: 可拖拽窗口分隔线需要垂直语义并包裹指示线，按 WAI-ARIA Window Splitter 规范使用 div[role="separator"]
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label="调整侧边栏宽度"
      aria-valuemin={MIN_SIDEBAR_WIDTH}
      aria-valuemax={maxWidth}
      aria-valuenow={width ?? DEFAULT_SIDEBAR_WIDTH}
      data-slot="sidebar-resizer"
      data-resizing={isResizing ? "true" : "false"}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      className={cn(
        "le:group le:relative le:z-10 le:-mx-[2px] le:w-1 le:shrink-0 le:cursor-col-resize le:select-none le:outline-none",
        isResizing && "le:bg-luban-selected"
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "le:pointer-events-none le:absolute le:inset-y-0 le:left-1/2 le:w-px le:-translate-x-1/2 le:transition-colors le:duration-150",
          isResizing ? "le:bg-luban-accent" : "le:bg-transparent le:group-hover:bg-luban-accent"
        )}
      />
    </div>
  );
}
