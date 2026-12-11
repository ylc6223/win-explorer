import {
  type FocusEvent,
  type KeyboardEvent,
  type RefObject,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
} from "react";

export interface ExplorerActiveSnapshot {
  /** 当前资源管理器实例是否处于激活焦点状态（组件内有焦点且窗口未失焦） */
  isActive: boolean;
  /** 当前是否处于键盘导航模式（鼠标操作时为 false，按下导航键盘时为 true） */
  isKeyboardFocus: boolean;
}

/** 资源管理器活跃焦点状态的外部订阅源，避免焦点切换触发整个布局树重渲染 */
export interface ExplorerActiveStore {
  getSnapshot: () => ExplorerActiveSnapshot;
  subscribe: (listener: () => void) => () => void;
}

export const ExplorerActiveContext = createContext<ExplorerActiveStore | null>(null);

const FALLBACK_SNAPSHOT: ExplorerActiveSnapshot = {
  isActive: true,
  isKeyboardFocus: false,
};

const NOOP_SUBSCRIBE = () => () => {};

/**
 * 细粒度订阅当前实例的焦点活跃状态。
 * 只有 selector 返回的原始值实际变化时才触发组件重渲染；
 * 若脱离 ExplorerLayout 独立渲染，则回退到传入的 fallback 值。
 */
export function useExplorerActiveSelector<T>(
  selector: (snapshot: ExplorerActiveSnapshot) => T,
  fallback: T
): T {
  const store = useContext(ExplorerActiveContext);
  const getSnapshot = useCallback(
    () => (store ? selector(store.getSnapshot()) : fallback),
    [fallback, selector, store]
  );
  return useSyncExternalStore(store ? store.subscribe : NOOP_SUBSCRIBE, getSnapshot, () =>
    store ? selector(FALLBACK_SNAPSHOT) : fallback
  );
}

export interface UseExplorerActiveReturn {
  /** 稳定的外部订阅源，供上下文与细粒度列表行按需订阅 */
  activeStore: ExplorerActiveStore;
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
 *
 * 状态通过外部订阅源 + 直接同步根节点 data 属性维护，
 * 避免首次点击获焦时触发整个 ExplorerLayout 与全部未选中文件行重渲染。
 */
export function useExplorerActive(
  layoutRef?: RefObject<HTMLElement | null>
): UseExplorerActiveReturn {
  const hasFocusWithinRef = useRef(false);
  const keyboardFocusRef = useRef(false);
  const windowFocusedRef = useRef(typeof document === "undefined" ? true : document.hasFocus());
  const snapshotRef = useRef<ExplorerActiveSnapshot>({
    isActive: false,
    isKeyboardFocus: false,
  });
  const listenersRef = useRef(new Set<() => void>());
  const storeRef = useRef<ExplorerActiveStore | null>(null);

  if (!storeRef.current) {
    storeRef.current = {
      getSnapshot: () => snapshotRef.current,
      subscribe: (listener) => {
        listenersRef.current.add(listener);
        return () => {
          listenersRef.current.delete(listener);
        };
      },
    };
  }

  const syncSnapshot = useCallback(() => {
    const nextIsActive = hasFocusWithinRef.current && windowFocusedRef.current;
    const nextIsKeyboardFocus = nextIsActive && keyboardFocusRef.current;
    const prev = snapshotRef.current;
    if (prev.isActive === nextIsActive && prev.isKeyboardFocus === nextIsKeyboardFocus) {
      return;
    }
    snapshotRef.current = {
      isActive: nextIsActive,
      isKeyboardFocus: nextIsKeyboardFocus,
    };
    const el = layoutRef?.current;
    if (el) {
      el.dataset.active = nextIsActive ? "true" : "false";
      el.dataset.focusVisible = nextIsKeyboardFocus ? "true" : "false";
    }
    for (const listener of listenersRef.current) {
      listener();
    }
  }, [layoutRef]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleWindowFocus = () => {
      windowFocusedRef.current = true;
      syncSnapshot();
    };
    const handleWindowBlur = () => {
      windowFocusedRef.current = false;
      syncSnapshot();
    };
    window.addEventListener("focus", handleWindowFocus);
    window.addEventListener("blur", handleWindowBlur);
    return () => {
      window.removeEventListener("focus", handleWindowFocus);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, [syncSnapshot]);

  const onPointerDownCapture = useCallback(() => {
    keyboardFocusRef.current = false;
    syncSnapshot();
  }, [syncSnapshot]);

  const onKeyDownCapture = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (KEYBOARD_FOCUS_KEYS.has(event.key)) {
        keyboardFocusRef.current = true;
        syncSnapshot();
      }
    },
    [syncSnapshot]
  );

  const onFocusCapture = useCallback(() => {
    hasFocusWithinRef.current = true;
    windowFocusedRef.current = true;
    syncSnapshot();
  }, [syncSnapshot]);

  const onBlurCapture = useCallback(
    (event: FocusEvent<HTMLElement>) => {
      const nextTarget = event.relatedTarget as Node | null;
      if (!nextTarget || !event.currentTarget.contains(nextTarget)) {
        hasFocusWithinRef.current = false;
        syncSnapshot();
      }
    },
    [syncSnapshot]
  );

  return {
    activeStore: storeRef.current,
    onFocusCapture,
    onBlurCapture,
    onPointerDownCapture,
    onKeyDownCapture,
  };
}
