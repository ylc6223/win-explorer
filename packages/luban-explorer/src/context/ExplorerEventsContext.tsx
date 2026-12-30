import type { FileItem } from "@win-explorer/core";
import { useIsomorphicLayoutEffect } from "@win-explorer/ui/luban";
import { type ReactNode, createContext, useContext, useEffect, useMemo, useRef } from "react";
import { useSelectedItems } from "../hooks/useDisplayedItems";
import { useFinderStoreApi } from "./FinderStoreContext";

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
  /** 选中项集合变化时触发（按当前屏幕实际显示列表解析，兼容目录、搜索与标签筛选） */
  onSelectionChange?: (items: FileItem[]) => void;
  /** 当前目录路径变化时触发（初始挂载不误触发） */
  onNavigate?: (path: string) => void;
  children: ReactNode;
}

interface ExplorerEventsContextValue {
  openFile: (item: FileItem) => void;
}

const ExplorerEventsContext = createContext<ExplorerEventsContextValue | null>(null);

/**
 * 承载宿主传入的外部交互事件回调（onOpenFile、onSelectionChange、onNavigate）。
 * 内部通过 ref 读取最新回调，避免宿主传入内联函数引发子树重渲染。
 */
export function ExplorerEventsProvider({
  onOpenFile,
  onSelectionChange,
  onNavigate,
  children,
}: ExplorerEventsProviderProps) {
  const storeApi = useFinderStoreApi();
  const selectedItems = useSelectedItems();
  const onOpenFileRef = useRef(onOpenFile);
  const onSelectionChangeRef = useRef(onSelectionChange);
  const onNavigateRef = useRef(onNavigate);
  const lastSelectedRef = useRef<FileItem[]>(selectedItems);

  useIsomorphicLayoutEffect(() => {
    onOpenFileRef.current = onOpenFile;
  }, [onOpenFile]);

  useIsomorphicLayoutEffect(() => {
    onSelectionChangeRef.current = onSelectionChange;
  }, [onSelectionChange]);

  useIsomorphicLayoutEffect(() => {
    onNavigateRef.current = onNavigate;
  }, [onNavigate]);

  useEffect(() => {
    if (!sameSelectionItems(lastSelectedRef.current, selectedItems)) {
      lastSelectedRef.current = selectedItems;
      onSelectionChangeRef.current?.(selectedItems);
    }
  }, [selectedItems]);

  useEffect(() => {
    let lastPath = storeApi.getState().currentPath;
    return storeApi.subscribe((state) => {
      if (state.currentPath !== lastPath) {
        lastPath = state.currentPath;
        onNavigateRef.current?.(lastPath);
      }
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
