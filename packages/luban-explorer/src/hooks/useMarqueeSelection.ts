import type { FinderStoreApi } from "@win-explorer/core";
import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
} from "react";

export interface MarqueeRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export type MarqueeMode = "replace" | "add" | "toggle";

export interface BoxBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const DRAG_THRESHOLD_PX = 4;
const AUTO_SCROLL_EDGE_PX = 28;
const AUTO_SCROLL_MAX_STEP_PX = 18;

/** 判断两个矩形是否存在面积相交 */
export function rectsIntersect(a: BoxBounds, b: BoxBounds): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

/** 按框选模式合并初始选中集合与当前框选命中路径 */
export function computeMarqueeSelection(
  initial: ReadonlySet<string>,
  hits: readonly string[],
  mode: MarqueeMode
): Set<string> {
  if (mode === "replace") {
    return new Set(hits);
  }
  if (mode === "add") {
    const next = new Set(initial);
    for (const path of hits) next.add(path);
    return next;
  }
  const next = new Set(initial);
  for (const path of hits) {
    if (next.has(path)) {
      next.delete(path);
    } else {
      next.add(path);
    }
  }
  return next;
}

function setsEqual(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a.size !== b.size) return false;
  for (const value of a) {
    if (!b.has(value)) return false;
  }
  return true;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function computeScrollDelta(pointerPos: number, startEdge: number, endEdge: number): number {
  if (pointerPos < startEdge + AUTO_SCROLL_EDGE_PX) {
    const distance = startEdge + AUTO_SCROLL_EDGE_PX - pointerPos;
    const ratio = clamp(distance / (AUTO_SCROLL_EDGE_PX * 2), 0.15, 1);
    return -Math.ceil(ratio * AUTO_SCROLL_MAX_STEP_PX);
  }
  if (pointerPos > endEdge - AUTO_SCROLL_EDGE_PX) {
    const distance = pointerPos - (endEdge - AUTO_SCROLL_EDGE_PX);
    const ratio = clamp(distance / (AUTO_SCROLL_EDGE_PX * 2), 0.15, 1);
    return Math.ceil(ratio * AUTO_SCROLL_MAX_STEP_PX);
  }
  return 0;
}

export interface UseMarqueeSelectionOptions {
  containerRef: RefObject<HTMLElement | null>;
  storeApi: FinderStoreApi;
  itemSelector: string;
  ignoreSelector?: string;
  topInsetSelector?: string;
  onFocusContent?: () => void;
}

export interface MarqueeRectStore {
  getSnapshot: () => MarqueeRect | null;
  subscribe: (listener: () => void) => () => void;
}

export interface UseMarqueeSelectionReturn {
  marqueeStore: MarqueeRectStore;
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  consumeJustDragged: () => boolean;
}

interface CachedItemBounds {
  path: string;
  bounds: BoxBounds;
}

interface DragSession {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startContentX: number;
  startContentY: number;
  lastClientX: number;
  lastClientY: number;
  contentMaxWidth: number;
  contentMaxHeight: number;
  containerRect: { left: number; top: number; right: number; bottom: number };
  topInset: number;
  cachedItems: CachedItemBounds[] | null;
  mode: MarqueeMode;
  initialSelection: Set<string>;
  initialAnchor: string | null;
  initialFocused: string | null;
  active: boolean;
}

/**
 * 列表空白区域拖拽框选 Hook，复用于 LUBAN 五种内容视图。
 * 支持拖拽阈值、普通/Ctrl/Shift 模式、Esc 取消恢复与贴近边缘自动滚动。
 */
export function useMarqueeSelection({
  containerRef,
  storeApi,
  itemSelector,
  ignoreSelector = "thead, button, [role='checkbox'], input, textarea, select, a",
  topInsetSelector,
  onFocusContent,
}: UseMarqueeSelectionOptions): UseMarqueeSelectionReturn {
  const rectRef = useRef<MarqueeRect | null>(null);
  const listenersRef = useRef(new Set<() => void>());
  const marqueeStoreRef = useRef<MarqueeRectStore | null>(null);
  if (!marqueeStoreRef.current) {
    marqueeStoreRef.current = {
      getSnapshot: () => rectRef.current,
      subscribe: (listener) => {
        listenersRef.current.add(listener);
        return () => {
          listenersRef.current.delete(listener);
        };
      },
    };
  }

  const setMarqueeRect = useCallback((next: MarqueeRect | null) => {
    const prev = rectRef.current;
    if (
      prev === next ||
      (prev !== null &&
        next !== null &&
        prev.left === next.left &&
        prev.top === next.top &&
        prev.width === next.width &&
        prev.height === next.height)
    ) {
      return;
    }
    rectRef.current = next;
    for (const listener of listenersRef.current) {
      listener();
    }
  }, []);

  const sessionRef = useRef<DragSession | null>(null);
  const justDraggedRef = useRef(false);
  const justDraggedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const moveRafIdRef = useRef<number | null>(null);
  const hasPendingMoveRef = useRef(false);
  const cleanupListenersRef = useRef<(() => void) | null>(null);
  const cleanupPendingReleaseRef = useRef<(() => void) | null>(null);

  const clearJustDraggedTimer = useCallback(() => {
    if (justDraggedTimerRef.current !== null) {
      clearTimeout(justDraggedTimerRef.current);
      justDraggedTimerRef.current = null;
    }
  }, []);

  const scheduleJustDraggedReset = useCallback(() => {
    clearJustDraggedTimer();
    justDraggedTimerRef.current = setTimeout(() => {
      justDraggedRef.current = false;
      justDraggedTimerRef.current = null;
    }, 0);
  }, [clearJustDraggedTimer]);

  const clearPendingRelease = useCallback(() => {
    cleanupPendingReleaseRef.current?.();
    cleanupPendingReleaseRef.current = null;
  }, []);

  const measureTopInset = useCallback(
    (container: HTMLElement): number => {
      if (!topInsetSelector) return 0;
      const header = container.querySelector<HTMLElement>(topInsetSelector);
      if (!header) return 0;
      const height = header.getBoundingClientRect().height;
      return height > 0 ? height : header.offsetHeight;
    },
    [topInsetSelector]
  );

  const stopAutoScroll = useCallback(() => {
    if (rafIdRef.current !== null && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(rafIdRef.current);
    }
    rafIdRef.current = null;
  }, []);

  const cancelPendingMoveFrame = useCallback(() => {
    if (moveRafIdRef.current !== null && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(moveRafIdRef.current);
    }
    moveRafIdRef.current = null;
    hasPendingMoveRef.current = false;
  }, []);

  const collectSessionGeometry = useCallback(
    (container: HTMLElement, session: DragSession) => {
      const rect = container.getBoundingClientRect();
      session.containerRect = {
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
      };
      session.topInset = measureTopInset(container);
      const scrollLeft = container.scrollLeft;
      const scrollTop = container.scrollTop;
      const items: CachedItemBounds[] = [];
      const elements = container.querySelectorAll<HTMLElement>(itemSelector);
      for (const el of elements) {
        const path = el.dataset.path;
        if (!path) continue;
        const itemRect = el.getBoundingClientRect();
        if (itemRect.width === 0 && itemRect.height === 0) continue;
        const itemLeft = itemRect.left - rect.left + scrollLeft;
        const itemTop = itemRect.top - rect.top + scrollTop;
        items.push({
          path,
          bounds: {
            left: itemLeft,
            top: itemTop,
            right: itemLeft + itemRect.width,
            bottom: itemTop + itemRect.height,
          },
        });
      }
      session.cachedItems = items;
    },
    [itemSelector, measureTopInset]
  );

  const updateSelectionFromPointer = useCallback(
    (session: DragSession) => {
      const container = containerRef.current;
      if (!container) return;

      if (!session.cachedItems) {
        collectSessionGeometry(container, session);
      }

      const rect = session.containerRect;
      const topInset = session.topInset;
      const scrollLeft = container.scrollLeft;
      const scrollTop = container.scrollTop;
      const minContentY = scrollTop + topInset;
      const currentX = clamp(
        session.lastClientX - rect.left + scrollLeft,
        0,
        session.contentMaxWidth
      );
      const currentY = clamp(
        session.lastClientY - rect.top + scrollTop,
        minContentY,
        session.contentMaxHeight
      );

      const left = Math.min(session.startContentX, currentX);
      const rawTop = Math.min(session.startContentY, currentY);
      const bottom = Math.max(session.startContentY, currentY);
      const top = Math.max(rawTop, minContentY);
      const width = Math.abs(currentX - session.startContentX);
      const height = Math.max(0, bottom - top);

      setMarqueeRect({ left, top, width, height });

      const marqueeBounds: BoxBounds = {
        left,
        top: rawTop,
        right: left + width,
        bottom,
      };

      const hits: string[] = [];
      const cachedItems = session.cachedItems ?? [];
      for (let i = 0; i < cachedItems.length; i++) {
        const entry = cachedItems[i];
        if (entry && rectsIntersect(marqueeBounds, entry.bounds)) {
          hits.push(entry.path);
        }
      }

      const nextSelection = computeMarqueeSelection(session.initialSelection, hits, session.mode);
      const currentState = storeApi.getState();
      if (!setsEqual(currentState.selectedPaths, nextSelection)) {
        const lastHit = hits.at(-1) ?? null;
        currentState.setSelection(nextSelection, {
          anchorPath: lastHit ?? session.initialAnchor,
          focusedPath: session.initialFocused ?? lastHit,
        });
      }
    },
    [collectSessionGeometry, containerRef, setMarqueeRect, storeApi]
  );

  const endSession = useCallback(
    (restoreSnapshot: boolean, waitForPointerRelease = false) => {
      const session = sessionRef.current;
      const flushFinalMove = !restoreSnapshot && hasPendingMoveRef.current && session?.active;
      cancelPendingMoveFrame();
      stopAutoScroll();
      cleanupListenersRef.current?.();
      cleanupListenersRef.current = null;
      sessionRef.current = null;

      if (flushFinalMove && session) {
        updateSelectionFromPointer(session);
      }

      if (session?.active) {
        justDraggedRef.current = true;
        clearPendingRelease();
        clearJustDraggedTimer();

        if (waitForPointerRelease) {
          const cancelledPointerId = session.pointerId;
          const finishPendingRelease = (event?: Event) => {
            if (
              event &&
              "pointerId" in event &&
              (event as PointerEvent).pointerId !== cancelledPointerId
            ) {
              return;
            }
            clearPendingRelease();
            if (event?.type === "blur") {
              justDraggedRef.current = false;
              clearJustDraggedTimer();
              return;
            }
            scheduleJustDraggedReset();
          };
          window.addEventListener("pointerup", finishPendingRelease);
          window.addEventListener("pointercancel", finishPendingRelease);
          window.addEventListener("blur", finishPendingRelease);
          cleanupPendingReleaseRef.current = () => {
            window.removeEventListener("pointerup", finishPendingRelease);
            window.removeEventListener("pointercancel", finishPendingRelease);
            window.removeEventListener("blur", finishPendingRelease);
          };
        } else {
          scheduleJustDraggedReset();
        }

        if (restoreSnapshot) {
          storeApi.getState().setSelection(session.initialSelection, {
            anchorPath: session.initialAnchor,
            focusedPath: session.initialFocused,
          });
        }
      }
      setMarqueeRect(null);
    },
    [
      cancelPendingMoveFrame,
      clearJustDraggedTimer,
      clearPendingRelease,
      scheduleJustDraggedReset,
      setMarqueeRect,
      stopAutoScroll,
      storeApi,
      updateSelectionFromPointer,
    ]
  );

  const scheduleAutoScroll = useCallback(() => {
    if (rafIdRef.current !== null || typeof requestAnimationFrame !== "function") return;
    const tick = () => {
      rafIdRef.current = null;
      const session = sessionRef.current;
      const container = containerRef.current;
      if (!session || !session.active || !container) return;

      const rect = session.containerRect;
      const topInset = session.topInset;
      const dy = computeScrollDelta(session.lastClientY, rect.top + topInset, rect.bottom);
      const dx = computeScrollDelta(session.lastClientX, rect.left, rect.right);

      let scrolled = false;
      if (dy !== 0) {
        const nextTop = clamp(
          container.scrollTop + dy,
          0,
          Math.max(0, container.scrollHeight - container.clientHeight)
        );
        if (nextTop !== container.scrollTop) {
          container.scrollTop = nextTop;
          scrolled = true;
        }
      }
      if (dx !== 0) {
        const nextLeft = clamp(
          container.scrollLeft + dx,
          0,
          Math.max(0, container.scrollWidth - container.clientWidth)
        );
        if (nextLeft !== container.scrollLeft) {
          container.scrollLeft = nextLeft;
          scrolled = true;
        }
      }

      if (scrolled) {
        updateSelectionFromPointer(session);
        rafIdRef.current = requestAnimationFrame(tick);
      }
    };
    rafIdRef.current = requestAnimationFrame(tick);
  }, [containerRef, updateSelectionFromPointer]);

  useEffect(() => {
    return () => {
      cancelPendingMoveFrame();
      stopAutoScroll();
      clearPendingRelease();
      clearJustDraggedTimer();
      cleanupListenersRef.current?.();
      cleanupListenersRef.current = null;
      sessionRef.current = null;
    };
  }, [cancelPendingMoveFrame, clearJustDraggedTimer, clearPendingRelease, stopAutoScroll]);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      if (sessionRef.current) return;
      clearPendingRelease();
      clearJustDraggedTimer();
      justDraggedRef.current = false;

      const container = containerRef.current;
      const target = event.target as HTMLElement | null;
      if (!container || !target) return;

      if (target.closest(itemSelector)) return;
      if (ignoreSelector && target.closest(ignoreSelector)) return;

      const rect = container.getBoundingClientRect();
      if (container.clientWidth > 0 && event.clientX > rect.left + container.clientWidth) {
        return;
      }
      if (container.clientHeight > 0 && event.clientY > rect.top + container.clientHeight) {
        return;
      }

      onFocusContent?.();

      const state = storeApi.getState();
      const mod = event.ctrlKey || event.metaKey;
      const mode: MarqueeMode = mod ? "toggle" : event.shiftKey ? "add" : "replace";
      const contentMaxWidth = Math.max(container.clientWidth, container.scrollWidth, rect.width);
      const contentMaxHeight = Math.max(
        container.clientHeight,
        container.scrollHeight,
        rect.height
      );

      const topInset = measureTopInset(container);
      const minContentY = container.scrollTop + topInset;
      const session: DragSession = {
        pointerId: event.pointerId,
        startClientX: event.clientX,
        startClientY: event.clientY,
        startContentX: clamp(event.clientX - rect.left + container.scrollLeft, 0, contentMaxWidth),
        startContentY: clamp(
          event.clientY - rect.top + container.scrollTop,
          minContentY,
          contentMaxHeight
        ),
        lastClientX: event.clientX,
        lastClientY: event.clientY,
        contentMaxWidth,
        contentMaxHeight,
        containerRect: {
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
        },
        topInset,
        cachedItems: null,
        mode,
        initialSelection: new Set(state.selectedPaths),
        initialAnchor: state.anchorPath,
        initialFocused: state.focusedPath,
        active: false,
      };
      sessionRef.current = session;

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const current = sessionRef.current;
        if (!current || moveEvent.pointerId !== current.pointerId) return;
        current.lastClientX = moveEvent.clientX;
        current.lastClientY = moveEvent.clientY;

        if (!current.active) {
          const distance = Math.hypot(
            moveEvent.clientX - current.startClientX,
            moveEvent.clientY - current.startClientY
          );
          if (distance < DRAG_THRESHOLD_PX) return;
          current.active = true;
          updateSelectionFromPointer(current);
          scheduleAutoScroll();
          return;
        }

        hasPendingMoveRef.current = true;
        if (typeof requestAnimationFrame !== "function") {
          hasPendingMoveRef.current = false;
          updateSelectionFromPointer(current);
          scheduleAutoScroll();
          return;
        }
        if (moveRafIdRef.current === null) {
          moveRafIdRef.current = requestAnimationFrame(() => {
            moveRafIdRef.current = null;
            hasPendingMoveRef.current = false;
            const latest = sessionRef.current;
            if (!latest?.active) return;
            updateSelectionFromPointer(latest);
            scheduleAutoScroll();
          });
        }
      };

      const handleResize = () => {
        const current = sessionRef.current;
        if (current) {
          current.cachedItems = null;
        }
      };

      const handlePointerUp = (upEvent: PointerEvent) => {
        const current = sessionRef.current;
        if (!current || upEvent.pointerId !== current.pointerId) return;
        endSession(false);
      };

      const handlePointerCancel = (cancelEvent: PointerEvent) => {
        const current = sessionRef.current;
        if (!current || cancelEvent.pointerId !== current.pointerId) return;
        endSession(true);
      };

      const handleKeyDown = (keyEvent: KeyboardEvent) => {
        if (keyEvent.key !== "Escape") return;
        const current = sessionRef.current;
        if (!current?.active) return;
        keyEvent.preventDefault();
        keyEvent.stopPropagation();
        endSession(true, true);
      };

      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", handlePointerUp);
      window.addEventListener("pointercancel", handlePointerCancel);
      window.addEventListener("keydown", handleKeyDown, true);
      window.addEventListener("resize", handleResize);

      cleanupListenersRef.current = () => {
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", handlePointerUp);
        window.removeEventListener("pointercancel", handlePointerCancel);
        window.removeEventListener("keydown", handleKeyDown, true);
        window.removeEventListener("resize", handleResize);
      };
    },
    [
      clearJustDraggedTimer,
      clearPendingRelease,
      containerRef,
      endSession,
      ignoreSelector,
      itemSelector,
      measureTopInset,
      onFocusContent,
      scheduleAutoScroll,
      storeApi,
      updateSelectionFromPointer,
    ]
  );

  const consumeJustDragged = useCallback(() => {
    clearPendingRelease();
    clearJustDraggedTimer();
    if (!justDraggedRef.current) return false;
    justDraggedRef.current = false;
    return true;
  }, [clearJustDraggedTimer, clearPendingRelease]);

  return {
    marqueeStore: marqueeStoreRef.current,
    onPointerDown,
    consumeJustDragged,
  };
}
