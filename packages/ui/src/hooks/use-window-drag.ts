import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type * as React from "react";
import { useIsomorphicLayoutEffect } from "./use-isomorphic-layout-effect";

export interface WindowPosition {
  x: number;
  y: number;
}

export type WindowDragBounds = React.RefObject<HTMLElement | null> | "viewport" | false;

export interface UseWindowDragOptions {
  /** 初始偏移量，仅在组件首次挂载时生效，默认 { x: 0, y: 0 } */
  initialPosition?: WindowPosition;
  /**
   * 受控偏移量（传入后由外部管理位置状态）。
   * 每次拖动都以按下鼠标时的位置作为起点；如果需要在拖动中途强行改位，
   * 请调用 setPosition / resetPosition 或临时设置 disabled。
   */
  position?: WindowPosition;
  /** 拖动过程中位置变化时触发，参数为本次计算出的目标位置 */
  onPositionChange?: (position: WindowPosition) => void;
  /**
   * 拖动正常结束时触发（仅在实际拖动超过阈值后调用）。
   * 参数固定为本次拖动最后一次计算出的位置，与最后一次 onPositionChange 一致；
   * 如果拖动因 disabled、组件卸载、手动设位或新拖动打断而取消，则不会触发。
   */
  onDragEnd?: (position: WindowPosition) => void;
  /** 是否禁用拖动，例如窗口最大化时设为 true */
  disabled?: boolean;
  /** 窗口元素的 ref，用于结合 bounds 限制拖动范围（按下鼠标时读取当前尺寸） */
  windowRef?: React.RefObject<HTMLElement | null>;
  /**
   * 限制拖动范围的边界：
   * - "viewport"（默认）：按当前视口限制，拖动时窗口缩放也会实时生效；
   * - 容器 ref：按按下鼠标时该容器的位置和尺寸限制；
   * - false：不限制拖动范围。
   * 注意：需要同时传入有效的 windowRef，边界限制才会生效。
   */
  bounds?: WindowDragBounds;
  /** 窗口拖向左右边缘时，至少留在边界内的可视宽度（px），避免窗口被拖丢，默认 80 */
  minVisibleWidth?: number;
  /** 窗口拖向底部边缘时，至少留在边界内的顶部高度（px），避免标题栏被拖出视野，默认 40 */
  minVisibleHeight?: number;
  /** 开始拖动前的最小移动距离（px），防止轻轻点击或双击时误触发拖动，默认 3 */
  dragThreshold?: number;
  /** 点击匹配该选择器的元素（如按钮、输入框）时不触发拖动 */
  ignoreSelector?: string;
}

export interface UseWindowDragReturn {
  /** 当前位置偏移量 { x, y } */
  position: WindowPosition;
  /** 当前是否正在拖动（移动超过阈值后才为 true） */
  isDragging: boolean;
  /** 标题栏按下事件处理函数，可直接传给 WinWindowFrame 的 onTitleBarPointerDown */
  onTitleBarPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
  /** 手动设置位置（若正在拖动，会先取消本次拖动） */
  setPosition: (position: WindowPosition) => void;
  /** 重置回首次挂载时的初始位置（若正在拖动，会先取消本次拖动） */
  resetPosition: () => void;
  /** 可直接合并到窗口容器 style 的样式对象（使用 translate3d 平移） */
  dragStyle: React.CSSProperties;
}

interface BoundsRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface CalculateDragPositionParams {
  startPosition: WindowPosition;
  rawDx: number;
  rawDy: number;
  windowRect: DOMRect | null;
  boundsRect: BoundsRect | null;
  minVisibleWidth: number;
  minVisibleHeight: number;
}

type DragEndReason =
  | "pointerup"
  | "pointercancel"
  | "blur"
  | "lostpointercapture"
  | "disabled"
  | "unmount"
  | "interrupted"
  | "manual";

type BoundsMode = "viewport" | "static" | "none";

interface ActiveDragSession {
  pointerId: number;
  captureTarget: HTMLElement | null;
  hasCaptured: boolean;
  startClientX: number;
  startClientY: number;
  startPosition: WindowPosition;
  latestPosition: WindowPosition;
  pendingPosition: WindowPosition | null;
  rafId: number | null;
  moved: boolean;
  lockedUserSelect: boolean;
  windowRect: DOMRect | null;
  boundsMode: BoundsMode;
  staticBoundsRect: BoundsRect | null;
  minVisibleWidth: number;
  minVisibleHeight: number;
  dragThreshold: number;
  cleanupListeners: (() => void) | null;
}

const DEFAULT_POSITION: WindowPosition = { x: 0, y: 0 };
export const MIN_VISIBLE_WINDOW_WIDTH = 80;
export const MIN_VISIBLE_WINDOW_HEIGHT = 40;
const DEFAULT_IGNORE_SELECTOR = "button, input, textarea, select, a, [data-no-drag]";

// 用计数管理 body.userSelect，避免多个窗口同时拖动时互相覆盖或提前恢复
let userSelectLockCount = 0;
let savedBodyUserSelect: string | null = null;

function lockBodyUserSelect(): boolean {
  if (typeof document === "undefined") return false;
  if (userSelectLockCount === 0) {
    savedBodyUserSelect = document.body.style.userSelect;
    document.body.style.userSelect = "none";
  }
  userSelectLockCount += 1;
  return true;
}

function unlockBodyUserSelect(): void {
  if (typeof document === "undefined" || userSelectLockCount === 0) return;
  userSelectLockCount -= 1;
  if (userSelectLockCount === 0 && savedBodyUserSelect !== null) {
    document.body.style.userSelect = savedBodyUserSelect;
    savedBodyUserSelect = null;
  }
}

function resolveViewportBoundsRect(): BoundsRect | null {
  if (typeof window === "undefined") {
    return null;
  }
  return {
    left: 0,
    top: 0,
    right: window.innerWidth,
    bottom: window.innerHeight,
  };
}

function resolveStaticBoundsRect(bounds: React.RefObject<HTMLElement | null>): BoundsRect | null {
  if (typeof window === "undefined") {
    return null;
  }
  const el = bounds.current;
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  return {
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
  };
}

function clampDelta(value: number, min: number, max: number): number {
  if (min > max) return min;
  return Math.min(max, Math.max(min, value));
}

function isCancelReason(reason: DragEndReason): boolean {
  return (
    reason === "disabled" || reason === "unmount" || reason === "interrupted" || reason === "manual"
  );
}

/**
 * 根据拖动起点、原始位移以及窗口和边界的尺寸，计算限制在安全范围内的目标位置。
 */
export function calculateDragPosition(params: CalculateDragPositionParams): WindowPosition {
  const { startPosition, rawDx, rawDy, windowRect, boundsRect, minVisibleWidth, minVisibleHeight } =
    params;

  let dx = rawDx;
  let dy = rawDy;

  if (windowRect && boundsRect) {
    const boundsWidth = Math.max(0, boundsRect.right - boundsRect.left);
    const boundsHeight = Math.max(0, boundsRect.bottom - boundsRect.top);
    const effectiveMinW = Math.min(Math.max(0, minVisibleWidth), windowRect.width, boundsWidth);
    const effectiveMinH = Math.min(Math.max(0, minVisibleHeight), windowRect.height, boundsHeight);

    const minDx = boundsRect.left + effectiveMinW - windowRect.right;
    const maxDx = boundsRect.right - effectiveMinW - windowRect.left;
    const minDy = boundsRect.top - windowRect.top;
    const maxDy = boundsRect.bottom - effectiveMinH - windowRect.top;

    dx = clampDelta(dx, minDx, maxDx);
    dy = clampDelta(dy, minDy, maxDy);
  }

  return {
    x: startPosition.x + dx,
    y: startPosition.y + dy,
  };
}

/**
 * 桌面窗口拖动平移 Hook（基于原生 Pointer Events）。
 *
 * - 支持非受控与受控位置，并通过 requestAnimationFrame 将高频移动合并为每帧最多更新一次
 * - 移动超过阈值后才进入拖动状态，避免误触标题栏的点击与双击
 * - 配合 windowRef 与 bounds 限制边界，防止窗口被拖出可视区域后无法拖回
 */
export function useWindowDrag(options: UseWindowDragOptions = {}): UseWindowDragReturn {
  const {
    initialPosition = DEFAULT_POSITION,
    position: controlledPosition,
    onPositionChange,
    onDragEnd,
    disabled = false,
    windowRef,
    bounds = "viewport",
    minVisibleWidth = MIN_VISIBLE_WINDOW_WIDTH,
    minVisibleHeight = MIN_VISIBLE_WINDOW_HEIGHT,
    dragThreshold = 3,
    ignoreSelector = DEFAULT_IGNORE_SELECTOR,
  } = options;

  const initialPositionRef = useRef<WindowPosition>({ ...initialPosition });
  const isControlled = controlledPosition !== undefined;
  const [internalPosition, setInternalPosition] = useState<WindowPosition>(() => ({
    ...initialPositionRef.current,
  }));
  const [isDragging, setIsDragging] = useState(false);

  const position = isControlled ? controlledPosition : internalPosition;

  const latestSnapshot = {
    position,
    isControlled,
    onPositionChange,
    onDragEnd,
    disabled,
    windowRef,
    bounds,
    minVisibleWidth,
    minVisibleHeight,
    dragThreshold,
    ignoreSelector,
  };
  const latestRef = useRef(latestSnapshot);

  // 在布局阶段同步最新配置，避免事件回调里读到旧的 props 或回调函数
  useIsomorphicLayoutEffect(() => {
    latestRef.current = latestSnapshot;
  });

  const sessionRef = useRef<ActiveDragSession | null>(null);

  const updatePosition = useCallback((next: WindowPosition) => {
    const { isControlled: controlled, onPositionChange: notify } = latestRef.current;
    if (!controlled) {
      setInternalPosition(next);
    }
    notify?.(next);
  }, []);

  const stopDrag = useCallback(
    (reason: DragEndReason) => {
      const session = sessionRef.current;
      if (!session) return;
      sessionRef.current = null;

      // 1. 先清理动画帧、事件监听、指针捕获与文字选中锁，防止外部回调报错导致状态残留
      if (session.rafId !== null) {
        cancelAnimationFrame(session.rafId);
        session.rafId = null;
      }

      session.cleanupListeners?.();
      session.cleanupListeners = null;

      if (session.hasCaptured && session.captureTarget) {
        try {
          if (session.captureTarget.hasPointerCapture(session.pointerId)) {
            session.captureTarget.releasePointerCapture(session.pointerId);
          }
        } catch {
          // 元素已卸载或指针已失效时忽略
        }
        session.hasCaptured = false;
      }

      if (session.lockedUserSelect) {
        unlockBodyUserSelect();
        session.lockedUserSelect = false;
      }

      const cancelled = isCancelReason(reason) || latestRef.current.disabled;
      const pendingPosition = session.pendingPosition;
      session.pendingPosition = null;

      if (!session.moved) {
        return;
      }

      if (reason !== "unmount") {
        setIsDragging(false);
      }

      // 2. 拖动被取消或已禁用时，丢弃尚未提交的位移，不再触发回调
      if (cancelled) {
        return;
      }

      // 3. 正常松手结束时，先把还没来得及在下一帧提交的最后一次位移补上，再通知 onDragEnd
      if (pendingPosition) {
        session.latestPosition = pendingPosition;
        updatePosition(pendingPosition);
      }

      latestRef.current.onDragEnd?.(session.latestPosition);
    },
    [updatePosition]
  );

  useEffect(() => {
    if (disabled) {
      stopDrag("disabled");
    }
  }, [disabled, stopDrag]);

  useEffect(() => {
    return () => {
      stopDrag("unmount");
    };
  }, [stopDrag]);

  const onTitleBarPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const current = latestRef.current;
      if (current.disabled || event.button !== 0 || event.isPrimary === false) {
        return;
      }

      // 点在标题栏里的按钮、输入框等交互元素上时，不启动拖动
      if (
        current.ignoreSelector &&
        event.target instanceof Element &&
        event.target.closest(current.ignoreSelector)
      ) {
        return;
      }

      stopDrag("interrupted");

      // 在按下时确定窗口尺寸和边界模式：视口模式拖动中实时读取宽高，容器模式复用按下时的位置和尺寸
      const windowEl = current.windowRef?.current ?? null;
      const windowRect = windowEl ? windowEl.getBoundingClientRect() : null;

      let boundsMode: BoundsMode = "none";
      let staticBoundsRect: BoundsRect | null = null;
      if (windowRect) {
        if (current.bounds === "viewport") {
          boundsMode = "viewport";
        } else if (current.bounds !== false) {
          boundsMode = "static";
          staticBoundsRect = resolveStaticBoundsRect(current.bounds);
        }
      }

      const captureTarget = event.currentTarget;
      const startPosition = { ...current.position };
      const session: ActiveDragSession = {
        pointerId: event.pointerId,
        captureTarget,
        hasCaptured: false,
        startClientX: event.clientX,
        startClientY: event.clientY,
        startPosition,
        latestPosition: startPosition,
        pendingPosition: null,
        rafId: null,
        moved: false,
        lockedUserSelect: false,
        windowRect,
        boundsMode,
        staticBoundsRect,
        minVisibleWidth: current.minVisibleWidth,
        minVisibleHeight: current.minVisibleHeight,
        dragThreshold: current.dragThreshold,
        cleanupListeners: null,
      };
      sessionRef.current = session;

      const flushFrame = () => {
        const active = sessionRef.current;
        if (!active || active !== session) return;
        active.rafId = null;

        if (latestRef.current.disabled) {
          stopDrag("disabled");
          return;
        }

        if (active.pendingPosition) {
          const next = active.pendingPosition;
          active.pendingPosition = null;
          active.latestPosition = next;
          updatePosition(next);
        }
      };

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const active = sessionRef.current;
        if (!active || active !== session || moveEvent.pointerId !== active.pointerId) return;

        if (latestRef.current.disabled) {
          stopDrag("disabled");
          return;
        }

        const rawDx = moveEvent.clientX - active.startClientX;
        const rawDy = moveEvent.clientY - active.startClientY;

        if (!active.moved && Math.hypot(rawDx, rawDy) < active.dragThreshold) {
          return;
        }

        const boundsRect =
          active.boundsMode === "viewport"
            ? resolveViewportBoundsRect()
            : active.boundsMode === "static"
              ? active.staticBoundsRect
              : null;

        const nextPosition = calculateDragPosition({
          startPosition: active.startPosition,
          rawDx,
          rawDy,
          windowRect: active.windowRect,
          boundsRect,
          minVisibleWidth: active.minVisibleWidth,
          minVisibleHeight: active.minVisibleHeight,
        });

        if (!active.moved) {
          // 首次移动超过阈值后，再锁定页面文字选中并尝试捕获指针（即便贴边被限制住也要进入拖动态）
          active.moved = true;
          active.lockedUserSelect = lockBodyUserSelect();
          if (active.captureTarget) {
            try {
              active.captureTarget.setPointerCapture(active.pointerId);
              active.hasCaptured = true;
            } catch {
              // 某些合成事件或已卸载元素不支持指针捕获，忽略即可，window 上的监听仍会继续追踪
            }
          }
          setIsDragging(true);
        }

        const lastScheduled = active.pendingPosition ?? active.latestPosition;
        if (nextPosition.x === lastScheduled.x && nextPosition.y === lastScheduled.y) {
          return;
        }

        active.pendingPosition = nextPosition;
        if (active.rafId === null) {
          active.rafId = requestAnimationFrame(flushFrame);
        }
      };

      const handlePointerUp = (upEvent: PointerEvent) => {
        if (sessionRef.current === session && upEvent.pointerId === session.pointerId) {
          stopDrag("pointerup");
        }
      };

      const handlePointerCancel = (cancelEvent: PointerEvent) => {
        if (sessionRef.current === session && cancelEvent.pointerId === session.pointerId) {
          stopDrag("pointercancel");
        }
      };

      const handleLostPointerCapture = (lostEvent: PointerEvent) => {
        if (sessionRef.current === session && lostEvent.pointerId === session.pointerId) {
          stopDrag("lostpointercapture");
        }
      };

      const handleWindowBlur = () => {
        if (sessionRef.current === session) {
          stopDrag("blur");
        }
      };

      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", handlePointerUp);
      window.addEventListener("pointercancel", handlePointerCancel);
      window.addEventListener("blur", handleWindowBlur);
      captureTarget.addEventListener("lostpointercapture", handleLostPointerCapture);

      session.cleanupListeners = () => {
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", handlePointerUp);
        window.removeEventListener("pointercancel", handlePointerCancel);
        window.removeEventListener("blur", handleWindowBlur);
        captureTarget.removeEventListener("lostpointercapture", handleLostPointerCapture);
      };
    },
    [stopDrag, updatePosition]
  );

  const setPosition = useCallback(
    (next: WindowPosition) => {
      stopDrag("manual");
      updatePosition(next);
    },
    [stopDrag, updatePosition]
  );

  const resetPosition = useCallback(() => {
    stopDrag("manual");
    updatePosition({ ...initialPositionRef.current });
  }, [stopDrag, updatePosition]);

  const dragStyle = useMemo<React.CSSProperties>(
    () => ({
      transform:
        position.x === 0 && position.y === 0
          ? undefined
          : `translate3d(${position.x}px, ${position.y}px, 0px)`,
      willChange: isDragging ? "transform" : undefined,
    }),
    [position.x, position.y, isDragging]
  );

  return {
    position,
    isDragging,
    onTitleBarPointerDown,
    setPosition,
    resetPosition,
    dragStyle,
  };
}
