import type { FileItem } from "@win-explorer/core";
import {
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export interface ExplorerEventsProviderProps {
  /** 用户双击或打开普通文件时触发 */
  onOpenFile?: (item: FileItem) => void;
  children: ReactNode;
}

interface ExplorerEventsContextValue {
  openFile: (item: FileItem) => void;
}

const ExplorerEventsContext = createContext<ExplorerEventsContextValue | null>(null);

/**
 * 承载宿主传入的外部交互事件回调（如 onOpenFile，以及后续扩展的业务事件）。
 *
 * Context 中只放一个引用永不变化的调度对象，内部通过 ref 读取最新回调，
 * 既避免宿主传入内联函数引发子树重渲染，也不会受到 viewMode 切换的影响。
 */
export function ExplorerEventsProvider({ onOpenFile, children }: ExplorerEventsProviderProps) {
  const onOpenFileRef = useRef(onOpenFile);
  useIsomorphicLayoutEffect(() => {
    onOpenFileRef.current = onOpenFile;
  }, [onOpenFile]);

  const events = useMemo<ExplorerEventsContextValue>(
    () => ({
      openFile: (item: FileItem) => {
        onOpenFileRef.current?.(item);
      },
    }),
    []
  );

  return <ExplorerEventsContext.Provider value={events}>{children}</ExplorerEventsContext.Provider>;
}

/** 获取当前实例用于触发“打开普通文件”的稳定回调 */
export function useFinderOpenFile(): (item: FileItem) => void {
  const ctx = useContext(ExplorerEventsContext);
  if (!ctx) {
    throw new Error("useFinderOpenFile 必须在 <FinderProvider> 内使用");
  }
  return ctx.openFile;
}
