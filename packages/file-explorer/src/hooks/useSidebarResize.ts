import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

/** 实测默认导航窗格宽度（01-details.png · navPane.width.normal） */
export const DEFAULT_SIDEBAR_WIDTH = 154;
/** 侧栏允许拖动的最小宽度（px） */
export const MIN_SIDEBAR_WIDTH = 120;
/** 侧栏允许拖动的最大绝对宽度（px） */
export const MAX_SIDEBAR_WIDTH = 420;

/**
 * 将侧栏宽度限制在安全范围内，避免拖到消失或把主内容区挤垮。
 */
export function clampSidebarWidth(rawWidth: number, containerWidth?: number): number {
  const halfContainer =
    containerWidth && containerWidth > 0 ? Math.floor(containerWidth * 0.5) : MAX_SIDEBAR_WIDTH;
  const maxWidth = Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, halfContainer));
  return Math.min(maxWidth, Math.max(MIN_SIDEBAR_WIDTH, Math.round(rawWidth)));
}

export interface UseSidebarResizeResult {
  /** 当前自定义宽度（px）；undefined 表示使用默认 CSS 变量宽度 */
  sidebarWidth: number | undefined;
  /** 是否正在拖动调整 */
  isResizing: boolean;
  /** 绑定在分隔线上的 pointerdown 处理函数 */
  handlePointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
  /** 双击分隔线恢复默认宽度 */
  handleDoubleClick: () => void;
}

/**
 * 左侧导航窗格拖拽调宽 Hook：
 * - 按住分隔线左右拖动实时更新宽度，自动受最小/最大宽度约束
 * - 双击分隔线复位默认宽度
 * - 组件卸载时自动清理 window 指针监听
 */
export function useSidebarResize(
  containerRef: RefObject<HTMLElement | null>
): UseSidebarResizeResult {
  const [sidebarWidth, setSidebarWidth] = useState<number | undefined>(undefined);
  const [isResizing, setIsResizing] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      event.preventDefault();

      cleanupRef.current?.();

      const startX = event.clientX;
      const sidebarEl = containerRef.current?.querySelector<HTMLElement>(
        '[data-slot="sidebar-nav"]'
      );
      const measuredWidth = sidebarEl?.getBoundingClientRect().width;
      const startWidth =
        sidebarWidth ??
        (measuredWidth && measuredWidth > 0 ? measuredWidth : DEFAULT_SIDEBAR_WIDTH);

      setIsResizing(true);

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const deltaX = moveEvent.clientX - startX;
        const containerWidth = containerRef.current?.clientWidth;
        setSidebarWidth(clampSidebarWidth(startWidth + deltaX, containerWidth));
      };

      const stopResize = () => {
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", stopResize);
        window.removeEventListener("pointercancel", stopResize);
        cleanupRef.current = null;
        setIsResizing(false);
      };

      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", stopResize);
      window.addEventListener("pointercancel", stopResize);
      cleanupRef.current = stopResize;
    },
    [containerRef, sidebarWidth]
  );

  const handleDoubleClick = useCallback(() => {
    setSidebarWidth(undefined);
  }, []);

  return {
    sidebarWidth,
    isResizing,
    handlePointerDown,
    handleDoubleClick,
  };
}
