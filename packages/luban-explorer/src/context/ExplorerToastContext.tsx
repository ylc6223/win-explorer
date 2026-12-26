import {
  type LubanToastMessage,
  type LubanToastTone,
  LubanToastViewport,
} from "@win-explorer/ui/luban";
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

const TOAST_DURATION_MS = 3500;
const MAX_VISIBLE_TOASTS = 3;

export type ExplorerNotify = (tone: LubanToastTone, message: string) => void;

interface ToastListValue {
  toasts: readonly LubanToastMessage[];
  dismissToast: (id: string) => void;
}

// 拆成两个 Context：弹出提示的方法引用永不变化，只有提示视口订阅会变化的列表
const NotifyContext = createContext<ExplorerNotify | null>(null);
const ToastListContext = createContext<ToastListValue | null>(null);

/** 容器内轻提示队列（挂载于 .le-root 内部，不污染宿主） */
export function ExplorerToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<LubanToastMessage[]>([]);
  const seqRef = useRef(0);
  const timersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback<ExplorerNotify>(
    (tone, message) => {
      const id = `luban-toast-${++seqRef.current}`;
      setToasts((prev) => [...prev.slice(-(MAX_VISIBLE_TOASTS - 1)), { id, tone, message }]);
      timersRef.current.set(
        id,
        setTimeout(() => {
          dismissToast(id);
        }, TOAST_DURATION_MS)
      );
    },
    [dismissToast]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    };
  }, []);

  const listValue = useMemo(() => ({ toasts, dismissToast }), [toasts, dismissToast]);

  return (
    <NotifyContext.Provider value={notify}>
      <ToastListContext.Provider value={listValue}>{children}</ToastListContext.Provider>
    </NotifyContext.Provider>
  );
}

/** 获取弹出容器内轻提示的稳定方法 */
export function useExplorerNotify(): ExplorerNotify {
  const notify = useContext(NotifyContext);
  if (!notify) {
    throw new Error("useExplorerNotify 必须在 <ExplorerToastProvider> 内部使用");
  }
  return notify;
}

/** 渲染当前实例的轻提示列表 */
export function ExplorerToastViewport() {
  const value = useContext(ToastListContext);
  if (!value) {
    throw new Error("ExplorerToastViewport 必须在 <ExplorerToastProvider> 内部使用");
  }
  return <LubanToastViewport items={value.toasts} onDismiss={value.dismissToast} />;
}
