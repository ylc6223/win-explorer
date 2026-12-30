import type { FileItem } from "@win-explorer/core";
import { useIsomorphicLayoutEffect } from "@win-explorer/ui/luban";
import {
  type MutableRefObject,
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { resolveSelectedItems, useDisplayedItems } from "../hooks/useDisplayedItems";
import { useFinderStore, useFinderStoreApi } from "./FinderStoreContext";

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
 * 独立的选区监听桥接组件：
 * 订阅当前屏幕实际显示的条目列表与选区路径，与命令栏插槽保持同一解析口径，
 * 且不触发外层 ExplorerEventsProvider 重渲染。
 */
function SelectionChangeBridge({
  onSelectionChangeRef,
}: {
  onSelectionChangeRef: MutableRefObject<((items: FileItem[]) => void) | undefined>;
}) {
  const storeApi = useFinderStoreApi();
  const selectedPaths = useFinderStore((s) => s.selectedPaths);
  const cache = useFinderStore((s) => s.cache);
  const { items: displayedItems } = useDisplayedItems();
  const lastSelectedRef = useRef<FileItem[]>(
    resolveSelectedItems(storeApi.getState(), displayedItems)
  );

  useEffect(() => {
    void selectedPaths;
    void cache;
    const nextSelected = resolveSelectedItems(storeApi.getState(), displayedItems);
    if (!sameSelectionItems(lastSelectedRef.current, nextSelected)) {
      lastSelectedRef.current = nextSelected;
      onSelectionChangeRef.current?.(nextSelected);
    }
  }, [cache, displayedItems, onSelectionChangeRef, selectedPaths, storeApi]);

  return null;
}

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
  const onOpenFileRef = useRef(onOpenFile);
  const onSelectionChangeRef = useRef(onSelectionChange);
  const onNavigateRef = useRef(onNavigate);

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

  return (
    <ExplorerEventsContext.Provider value={events}>
      <SelectionChangeBridge onSelectionChangeRef={onSelectionChangeRef} />
      {children}
    </ExplorerEventsContext.Provider>
  );
}

/** 获取当前实例用于触发“打开普通文件”的稳定回调 */
export function useFinderOpenFile(): (item: FileItem) => void {
  const ctx = useContext(ExplorerEventsContext);
  if (!ctx) {
    throw new Error("useFinderOpenFile 必须在 <FinderProvider> 内使用");
  }
  return ctx.openFile;
}
