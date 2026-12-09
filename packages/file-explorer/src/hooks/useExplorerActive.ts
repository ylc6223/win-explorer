import { type FocusEvent, type KeyboardEvent, useCallback, useEffect, useState } from "react";

export interface UseExplorerActiveReturn {
  /** 当前资源管理器实例是否处于激活焦点状态（组件内有焦点且窗口未失焦） */
  isActive: boolean;
  /** 当前是否处于键盘导航模式（鼠标操作时为 false，按下导航键盘时为 true） */
  isKeyboardFocus: boolean;
  /** 绑定到资源管理器外层容器的 onFocusCapture */
  onFocusCapture: () => void;
  /** 绑定到资源管理器外层容器的 onBlurCapture */
  onBlurCapture: (event: FocusEvent<HTMLElement>) => void;
  /** 绑定到资源管理器外层容器的 onPointerDownCapture */
  onPointerDownCapture: () => void;
  /** 绑定到资源管理器外层容器的 onKeyDownCapture */
  onKeyDownCapture: (event: KeyboardEvent<HTMLElement>) => void;
}

const KEYBOARD_FOCUS_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
  "Tab",
  " ",
  "Enter",
  "Escape",
]);

/**
 * 追踪单个 FileExplorer 实例的焦点活跃态与输入模态：
 * - 焦点移出实例或窗口失焦时，isActive = false，选中项切换为失焦灰态；
 * - 鼠标/触控点击操作时，isKeyboardFocus = false（不显示突兀的 1px 黑色焦点框）；
 * - 按下方向键、Home/End、Tab 等键盘导航键时，isKeyboardFocus = true（亮出 1px 焦点框）。
 */
export function useExplorerActive(): UseExplorerActiveReturn {
  const [hasFocusWithin, setHasFocusWithin] = useState(false);
  const [isKeyboardFocus, setIsKeyboardFocus] = useState(false);
  const [windowFocused, setWindowFocused] = useState(() =>
    typeof document === "undefined" ? true : document.hasFocus()
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleWindowFocus = () => setWindowFocused(true);
    const handleWindowBlur = () => setWindowFocused(false);
    window.addEventListener("focus", handleWindowFocus);
    window.addEventListener("blur", handleWindowBlur);
    return () => {
      window.removeEventListener("focus", handleWindowFocus);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, []);

  const onPointerDownCapture = useCallback(() => {
    setIsKeyboardFocus(false);
  }, []);

  const onKeyDownCapture = useCallback((event: KeyboardEvent<HTMLElement>) => {
    if (KEYBOARD_FOCUS_KEYS.has(event.key)) {
      setIsKeyboardFocus(true);
    }
  }, []);

  const onFocusCapture = useCallback(() => {
    setHasFocusWithin(true);
    setWindowFocused(true);
  }, []);

  const onBlurCapture = useCallback((event: FocusEvent<HTMLElement>) => {
    const nextTarget = event.relatedTarget as Node | null;
    if (!nextTarget || !event.currentTarget.contains(nextTarget)) {
      setHasFocusWithin(false);
    }
  }, []);

  const isActive = hasFocusWithin && windowFocused;

  return {
    isActive,
    isKeyboardFocus: isActive && isKeyboardFocus,
    onFocusCapture,
    onBlurCapture,
    onPointerDownCapture,
    onKeyDownCapture,
  };
}
