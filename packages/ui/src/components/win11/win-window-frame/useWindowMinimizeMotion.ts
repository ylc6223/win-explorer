import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect";
import type { Transition } from "motion/react";
import * as React from "react";

export interface MinimizeOffset {
  x: number;
  y: number;
}

const DEFAULT_FALLBACK_OFFSET_Y = 120;
const MINIMIZE_SCALE = 0.72;

/** Win11 收起曲线：干脆利落收进任务栏 */
const MINIMIZE_TRANSITION: Transition = {
  duration: 0.2,
  ease: [0.4, 0, 1, 1],
};

/** Win11 还原曲线：对齐 WinUI FastOutSlowIn 减速落位 */
const RESTORE_TRANSITION: Transition = {
  duration: 0.24,
  ease: [0.1, 0.9, 0.2, 1],
};

const INSTANT_TRANSITION: Transition = {
  duration: 0,
};

/**
 * 计算窗口外框中心到最小化落点（如任务栏图标）中心的位移差。
 * 未提供有效目标矩形时，回退为向窗口正下方收起。
 */
export function calculateMinimizeOffset(
  frameRect: Pick<DOMRectReadOnly, "left" | "top" | "width" | "height"> | null,
  targetRect: Pick<DOMRectReadOnly, "left" | "top" | "width" | "height"> | null
): MinimizeOffset {
  if (
    frameRect &&
    targetRect &&
    (frameRect.width > 0 || frameRect.height > 0) &&
    (targetRect.width > 0 || targetRect.height > 0)
  ) {
    return {
      x: Math.round(
        targetRect.left + targetRect.width / 2 - (frameRect.left + frameRect.width / 2)
      ),
      y: Math.round(
        targetRect.top + targetRect.height / 2 - (frameRect.top + frameRect.height / 2)
      ),
    };
  }

  const fallbackY =
    frameRect && frameRect.height > 0
      ? Math.max(80, Math.round(frameRect.height * 0.35))
      : DEFAULT_FALLBACK_OFFSET_Y;

  return { x: 0, y: fallbackY };
}

export interface UseWindowMinimizeMotionOptions {
  frameRef: React.RefObject<HTMLElement | null>;
  minimized: boolean;
  targetRef?: React.RefObject<HTMLElement | null>;
}

/**
 * 管理窗口最小化/还原的运动目标、过渡曲线与隐藏可见性：
 * - 测量对象固定为外层未变形的 frameRef，避免在动画半途或隐藏后二次测量失真
 * - 最小化动画结束后切为 visibility: hidden，还原时先恢复可见再反向展开
 */
export function useWindowMinimizeMotion({
  frameRef,
  minimized,
  targetRef,
}: UseWindowMinimizeMotionOptions) {
  const [offset, setOffset] = React.useState<MinimizeOffset>({
    x: 0,
    y: DEFAULT_FALLBACK_OFFSET_Y,
  });
  const [instantReposition, setInstantReposition] = React.useState(false);
  const [isHiddenAfterMinimize, setIsHiddenAfterMinimize] = React.useState(minimized);

  const measureOffset = React.useCallback((): MinimizeOffset => {
    const frameRect = frameRef.current?.getBoundingClientRect() ?? null;
    const targetRect = targetRef?.current?.getBoundingClientRect() ?? null;
    return calculateMinimizeOffset(frameRect, targetRect);
  }, [frameRef, targetRef]);

  useIsomorphicLayoutEffect(() => {
    if (minimized) {
      setInstantReposition(false);
      setOffset(measureOffset());
      return;
    }

    // 还原前立即恢复可见，保证展开动画完整呈现
    setIsHiddenAfterMinimize(false);
    setInstantReposition(false);
  }, [minimized, measureOffset]);

  // 最小化期间若视口尺寸变化，静默同步目标落点，确保下次还原仍从新图标位置弹回
  React.useEffect(() => {
    if (!minimized) {
      return;
    }

    const handleResize = () => {
      setInstantReposition(true);
      setOffset(measureOffset());
    };

    window.addEventListener("resize", handleResize, { passive: true });
    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, [minimized, measureOffset]);

  const handleAnimationComplete = React.useCallback(() => {
    if (minimized) {
      setIsHiddenAfterMinimize(true);
    }
  }, [minimized]);

  const animate = minimized
    ? {
        x: offset.x,
        y: offset.y,
        scale: MINIMIZE_SCALE,
        opacity: 0,
      }
    : {
        x: 0,
        y: 0,
        scale: 1,
        opacity: 1,
      };

  const transition = instantReposition
    ? INSTANT_TRANSITION
    : minimized
      ? MINIMIZE_TRANSITION
      : RESTORE_TRANSITION;

  return {
    animate,
    transition,
    isHiddenAfterMinimize: minimized && isHiddenAfterMinimize,
    handleAnimationComplete,
  };
}
