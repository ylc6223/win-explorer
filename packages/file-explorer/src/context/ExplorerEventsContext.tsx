import { type FileItem, selectSelectedItems } from "@win-explorer/core";
import {
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { useFinderStoreApi } from "./FinderStoreContext";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function sameSelectionItems(a: readonly FileItem[], b: readonly FileItem[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i]?.path !== b[i]?.path) return false;
  }
  return true;
}

export interface ExplorerEventsProviderProps {
  /** 用户双击或打开普通文件时触发 */
  onOpenFile?: (item: FileItem) => void;
  /** 选中项集合变化时触发 */
  onSelectionChange?: (items: FileItem[]) => void;
  children: ReactNode;
}

interface ExplorerEventsContextValue {
  openFile: (item: FileItem) => void;
}

const ExplorerEventsContext = createContext<ExplorerEventsContextValue | null>(null);

/**
 * 承载宿主传入的外部交互事件回调（如 onOpenFile、onSelectionChange 及后续扩展的业务事件）。
 *
 * Context 中只放一个引用永不变化的调度对象，内部通过 ref 读取最新回调，
 * 既避免宿主传入内联函数引发子树重渲染，也不会受到 viewMode 切换的影响。
 */
export function ExplorerEventsProvider({
  onOpenFile,
  onSelectionChange,
  children,
}: ExplorerEventsProviderProps) {
  const storeApi = useFinderStoreApi();
  const onOpenFileRef = useRef(onOpenFile);
  const onSelectionChangeRef = useRef(onSelectionChange);

  useIsomorphicLayoutEffect(() => {
    onOpenFileRef.current = onOpenFile;
  }, [onOpenFile]);

  useIsomorphicLayoutEffect(() => {
    onSelectionChangeRef.current = onSelectionChange;
  }, [onSelectionChange]);

  useEffect(() => {
    let lastSelected = selectSelectedItems(storeApi.getState());
    return storeApi.subscribe((state) => {
      const nextSelected = selectSelectedItems(state);
      if (sameSelectionItems(lastSelected, nextSelected)) return;
      lastSelected = nextSelected;
      onSelectionChangeRef.current?.(nextSelected);
    });
  }, [storeApi]);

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
