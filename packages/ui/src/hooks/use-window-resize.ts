import { type PointerEvent as ReactPointerEvent, useRef, useState } from "react";
import { useIsomorphicLayoutEffect } from "./use-isomorphic-layout-effect";
import {
  MIN_VISIBLE_WINDOW_HEIGHT,
  MIN_VISIBLE_WINDOW_WIDTH,
  type WindowPosition,
} from "./use-window-drag";

export type WindowResizeDirection = "n" | "s" | "w" | "e" | "nw" | "ne" | "sw" | "se";

export interface WindowSize {
  width: number;
  height: number;
}

/** 相对于桌面左上角的位置和窗口外框尺寸，单位为 CSS 像素。 */
export type WindowRect = WindowPosition & WindowSize;

export interface UseWindowResizeOptions {
  rect: WindowRect;
  bounds: WindowSize;
  minWidth: number;
  minHeight: number;
  disabled?: boolean;
  /** 仅在拉伸结束且尺寸有变化时保存。取消时直接丢弃预览。 */
  onResizeEnd: (rect: WindowRect) => void;
}

export type WindowResizeHandler = (
  event: ReactPointerEvent<HTMLDivElement>,
  direction: WindowResizeDirection
) => void;

/** 从按下时的外框计算，避免每帧累积误差。拖左边或上边时固定另一端。 */
export function calculateWindowResize(
  { rect, bounds, minWidth, minHeight }: Omit<UseWindowResizeOptions, "onResizeEnd" | "disabled">,
  direction: WindowResizeDirection,
  dx: number,
  dy: number
): WindowRect {
  let { x, y, width, height } = rect;
  const right = x + width;
  const bottom = y + height;
  // 窗口可能已被拖出桌面一部分，收窄时保留能拖回来的标题栏。
  const visibleWidth = Math.min(MIN_VISIBLE_WINDOW_WIDTH, width, bounds.width);
  const visibleHeight = Math.min(MIN_VISIBLE_WINDOW_HEIGHT, height, bounds.height);
  const minW = Math.min(
    width,
    Math.max(minWidth, visibleWidth - x, right - bounds.width + visibleWidth)
  );
  const minH = Math.min(
    height,
    Math.max(minHeight, visibleHeight - y, bottom - bounds.height + visibleHeight)
  );

  if (direction.includes("w")) {
    x = Math.max(0, right - bounds.width, Math.min(x + dx, right - minW));
    width = right - x;
  } else if (direction.includes("e")) {
    width = Math.max(minW, Math.min(width + dx, bounds.width - x, bounds.width));
  }
  if (direction.includes("n")) {
    y = Math.max(0, bottom - bounds.height, Math.min(y + dy, bottom - minH));
    height = bottom - y;
  } else if (direction.includes("s")) {
    height = Math.max(minH, Math.min(height + dy, bounds.height - y));
  }
  return { x, y, width, height };
}

export function useWindowResize(options: UseWindowResizeOptions) {
  const { disabled, bounds, onResizeEnd } = options;
  const [resizeRect, setResizeRect] = useState<WindowRect | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  // 桌面尺寸或最大化状态改变后，按下时的坐标已不能继续使用。
  useIsomorphicLayoutEffect(() => {
    setResizeRect(null);
    return () => cleanupRef.current?.();
  }, [disabled, bounds.width, bounds.height]);

  const onResizePointerDown: WindowResizeHandler = (event, direction) => {
    if (disabled || event.button !== 0 || event.isPrimary === false || cleanupRef.current) return;
    event.preventDefault();
    const { currentTarget: handle, pointerId, clientX, clientY } = event;
    const view = handle.ownerDocument.defaultView ?? window;

    let frame: number | undefined;
    let next = options.rect;

    function cleanup() {
      if (frame !== undefined) view.cancelAnimationFrame(frame);
      view.removeEventListener("pointermove", move);
      view.removeEventListener("pointerup", finish);
      view.removeEventListener("pointercancel", cancelPointer);
      view.removeEventListener("keydown", keyDown, true);
      view.removeEventListener("blur", cancel);
      handle.removeEventListener("lostpointercapture", cancelPointer);
      if (handle.hasPointerCapture?.(pointerId)) handle.releasePointerCapture(pointerId);
      cleanupRef.current = null;
    }

    function cancel() {
      cleanup();
      setResizeRect(null);
    }

    function cancelPointer(e: PointerEvent) {
      if (e.pointerId === pointerId) cancel();
    }

    function keyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      cancel();
    }

    function move(e: PointerEvent) {
      if (e.pointerId !== pointerId) return;
      next = calculateWindowResize(options, direction, e.clientX - clientX, e.clientY - clientY);
      if (frame !== undefined) return;
      frame = view.requestAnimationFrame(() => {
        frame = undefined;
        setResizeRect(next);
      });
    }

    function finish(e: PointerEvent) {
      if (e.pointerId !== pointerId) return;
      cleanup();
      setResizeRect(null);
      // 松手可能早于下一帧，直接提交最后一次指针移动的结果。
      if (next.width !== options.rect.width || next.height !== options.rect.height) {
        onResizeEnd(next);
      }
    }

    cleanupRef.current = cleanup;
    view.addEventListener("pointermove", move);
    view.addEventListener("pointerup", finish);
    view.addEventListener("pointercancel", cancelPointer);
    view.addEventListener("keydown", keyDown, true);
    view.addEventListener("blur", cancel);
    handle.addEventListener("lostpointercapture", cancelPointer);
    try {
      handle.setPointerCapture?.(pointerId);
    } catch {
      // 指针已离开感应区或浏览器不支持捕获时，仍可通过窗口监听完成拉伸。
    }
  };

  return { resizeRect, onResizePointerDown };
}
