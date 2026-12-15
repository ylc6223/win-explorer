import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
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
  /** 当前实际渲染宽度（px）；undefined 表示使用默认 CSS 变量宽度 */
  sidebarWidth: number | undefined;
  /** 当前容器允许的最大侧栏宽度（px） */
  maxSidebarWidth: number;
  /** 是否正在拖动调整 */
  isResizing: boolean;
  /** 绑定在分隔线上的 pointerdown 处理函数 */
  handlePointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
  /** 双击分隔线恢复默认宽度 */
  handleDoubleClick: () => void;
}

/**
 * 左侧导航窗格拖拽调宽 Hook：
 * - 记住用户主动拖出的目标宽度，容器变窄时自动按可用空间收紧以保留文件区，容器拉宽后恢复
 * - 双击分隔线复位默认宽度
 * - 组件卸载、指针取消或窗口失焦时自动清理 window 监听
 */
export function useSidebarResize(
  containerRef: RefObject<HTMLElement | null>
): UseSidebarResizeResult {
  const [preferredWidth, setPreferredWidth] = useState<number | undefined>(undefined);
  const [containerWidth, setContainerWidth] = useState<number | undefined>(undefined);
  const [isResizing, setIsResizing] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const measure = () => {
      const next = el.clientWidth;
      setContainerWidth(next > 0 ? next : undefined);
    };
    measure();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [containerRef]);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  const maxSidebarWidth = clampSidebarWidth(MAX_SIDEBAR_WIDTH, containerWidth);
  const effectiveDefault =
    containerWidth !== undefined
      ? clampSidebarWidth(DEFAULT_SIDEBAR_WIDTH, containerWidth)
      : DEFAULT_SIDEBAR_WIDTH;

  const sidebarWidth =
    preferredWidth !== undefined
      ? clampSidebarWidth(preferredWidth, containerWidth)
      : effectiveDefault < DEFAULT_SIDEBAR_WIDTH
        ? effectiveDefault
        : undefined;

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
        const latestContainerWidth = containerRef.current?.clientWidth;
        const nextContainerWidth =
          latestContainerWidth && latestContainerWidth > 0 ? latestContainerWidth : undefined;
        setPreferredWidth(clampSidebarWidth(startWidth + deltaX, nextContainerWidth));
      };

      const stopResize = () => {
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", stopResize);
        window.removeEventListener("pointercancel", stopResize);
        window.removeEventListener("blur", stopResize);
        cleanupRef.current = null;
        setIsResizing(false);
      };

      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", stopResize);
      window.addEventListener("pointercancel", stopResize);
      window.addEventListener("blur", stopResize);
      cleanupRef.current = stopResize;
    },
    [containerRef, sidebarWidth]
  );

  const handleDoubleClick = useCallback(() => {
    setPreferredWidth(undefined);
  }, []);

  return {
    sidebarWidth,
    maxSidebarWidth,
    isResizing,
    handlePointerDown,
    handleDoubleClick,
  };
}
