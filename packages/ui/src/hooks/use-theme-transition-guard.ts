import * as React from "react";
import { useIsomorphicLayoutEffect } from "./use-isomorphic-layout-effect";

/**
 * 主题或材质切换时，在当前帧短暂禁用容器子树内的 CSS 过渡，
 * 避免带有 hover/active 颜色过渡的控件相对无过渡的大块底板慢半拍变色。
 */
export function useThemeTransitionGuard(
  ref: React.RefObject<HTMLElement | null>,
  theme: string | undefined,
  material?: string | undefined
): void {
  const previousRef = React.useRef<{
    theme: string | undefined;
    material: string | undefined;
  } | null>(null);

  useIsomorphicLayoutEffect(() => {
    const previous = previousRef.current;
    previousRef.current = { theme, material };

    if (!previous) {
      return;
    }
    if (previous.theme === theme && previous.material === material) {
      return;
    }

    const element = ref.current;
    if (!element) {
      return;
    }

    element.setAttribute("data-theme-switching", "true");
    // 强制在 transition: none 生效的状态下结算新主题计算色值，阻止浏览器为旧色到新色起播过渡
    void element.offsetWidth;

    const timerId = window.setTimeout(() => {
      element.removeAttribute("data-theme-switching");
    }, 0);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [ref, theme, material]);
}
