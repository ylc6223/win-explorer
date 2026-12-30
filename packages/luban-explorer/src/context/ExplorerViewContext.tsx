import { useIsomorphicLayoutEffect } from "@win-explorer/ui/luban";
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import type { LubanExplorerAdapter, LubanLayoutMode, LubanViewMode } from "../types";
import {
  type ExplorerDrivesContextValue,
  ExplorerDrivesProvider,
  useLubanDrives,
} from "./ExplorerDrivesContext";
import {
  type ExplorerTagsContextValue,
  ExplorerTagsProvider,
  type LubanTagFilterState,
  useLubanTags,
} from "./ExplorerTagsContext";
import { useFinderStore, useFinderStoreApi } from "./FinderStoreContext";

export type { LubanTagFilterState };

export interface ExplorerViewProviderProps {
  /** LUBAN 扩展能力适配器（可选） */
  lubanAdapter?: LubanExplorerAdapter;
  /** 布局模式（window / embedded） */
  layoutMode?: LubanLayoutMode;
  /** 默认是否展开左侧边栏（不传时 window 为 true，embedded 为 false） */
  defaultSidebarOpen?: boolean;
  /** 默认是否展开右侧预览面板 */
  defaultPreviewOpen?: boolean;
  /** 受控视图模式 */
  viewMode?: LubanViewMode;
  /** 非受控初始视图模式，默认为 "large-icons" */
  defaultViewMode?: LubanViewMode;
  /** 视图模式切换回调 */
  onViewModeChange?: (mode: LubanViewMode) => void;
  children: ReactNode;
}

/** 仅包含视图模式、面板开关与隐藏文件桥接，不随磁盘/标签异步请求变化 */
export interface LubanLayoutContextValue {
  viewMode: LubanViewMode;
  setViewMode: (mode: LubanViewMode) => void;
  layoutMode: LubanLayoutMode;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  previewOpen: boolean;
  setPreviewOpen: (open: boolean) => void;
  togglePreview: () => void;
  showHidden: boolean;
  setShowHidden: (show: boolean) => void;
  toggleShowHidden: () => void;
  lubanAdapter?: LubanExplorerAdapter;
}

/** 兼容旧调用方的组合视图状态（新组件请优先按需使用 useLubanLayout / useLubanDrives / useLubanTags） */
export type LubanViewContextValue = LubanLayoutContextValue &
  Omit<ExplorerDrivesContextValue, "hasDrives"> &
  Omit<ExplorerTagsContextValue, "hasTags">;

const ExplorerLayoutContext = createContext<LubanLayoutContextValue | null>(null);

/**
 * 组合单个 LUBAN 实例的视图布局、磁盘扩展、标签扩展三个独立 Provider：
 * - `ExplorerLayoutContext`：视图模式、面板开关、隐藏文件桥接；
 * - `ExplorerDrivesProvider`：左侧磁盘空间列表；
 * - `ExplorerTagsProvider`：左侧标签列表与当前标签筛选态。
 */
export function ExplorerViewProvider({
  lubanAdapter,
  layoutMode = "window",
  defaultSidebarOpen,
  defaultPreviewOpen = false,
  viewMode: controlledViewMode,
  defaultViewMode = "large-icons",
  onViewModeChange,
  children,
}: ExplorerViewProviderProps) {
  const storeApi = useFinderStoreApi();
  const showHidden = useFinderStore((s) => s.showHidden);

  // 视图模式（受控/非受控）
  const [uncontrolledViewMode, setUncontrolledViewMode] = useState<LubanViewMode>(defaultViewMode);
  const isControlled = controlledViewMode !== undefined;
  const viewMode = isControlled ? controlledViewMode : uncontrolledViewMode;

  const currentViewModeRef = useRef(viewMode);
  const onViewModeChangeRef = useRef(onViewModeChange);
  useIsomorphicLayoutEffect(() => {
    currentViewModeRef.current = viewMode;
    onViewModeChangeRef.current = onViewModeChange;
  }, [viewMode, onViewModeChange]);

  const setViewMode = useCallback(
    (nextMode: LubanViewMode) => {
      if (nextMode === currentViewModeRef.current) return;
      if (!isControlled) {
        setUncontrolledViewMode(nextMode);
      }
      onViewModeChangeRef.current?.(nextMode);
    },
    [isControlled]
  );

  // 面板开关
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(
    defaultSidebarOpen ?? layoutMode === "window"
  );
  const [previewOpen, setPreviewOpen] = useState<boolean>(defaultPreviewOpen);

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((prev) => !prev);
  }, []);

  const togglePreview = useCallback(() => {
    setPreviewOpen((prev) => !prev);
  }, []);

  // 隐藏文件开关（桥接到 core store）
  const setShowHidden = useCallback(
    (next: boolean) => {
      storeApi.getState().setShowHidden(next);
    },
    [storeApi]
  );

  const toggleShowHidden = useCallback(() => {
    const state = storeApi.getState();
    state.setShowHidden(!state.showHidden);
  }, [storeApi]);

  const layoutValue = useMemo<LubanLayoutContextValue>(
    () => ({
      viewMode,
      setViewMode,
      layoutMode,
      sidebarOpen,
      setSidebarOpen,
      toggleSidebar,
      previewOpen,
      setPreviewOpen,
      togglePreview,
      showHidden,
      setShowHidden,
      toggleShowHidden,
      lubanAdapter,
    }),
    [
      viewMode,
      setViewMode,
      layoutMode,
      sidebarOpen,
      toggleSidebar,
      previewOpen,
      togglePreview,
      showHidden,
      setShowHidden,
      toggleShowHidden,
      lubanAdapter,
    ]
  );

  return (
    <ExplorerLayoutContext.Provider value={layoutValue}>
      <ExplorerDrivesProvider drivesApi={lubanAdapter?.drives}>
        <ExplorerTagsProvider tagsApi={lubanAdapter?.tags}>{children}</ExplorerTagsProvider>
      </ExplorerDrivesProvider>
    </ExplorerLayoutContext.Provider>
  );
}

/** 仅订阅视图模式、面板开关与隐藏文件状态（不受磁盘/标签异步请求影响） */
export function useLubanLayout(): LubanLayoutContextValue {
  const ctx = useContext(ExplorerLayoutContext);
  if (!ctx) {
    throw new Error("useLubanLayout 必须在 <FinderProvider> 内使用");
  }
  return ctx;
}

/** 兼容旧调用方的组合 Hook；新组件请优先按需使用 useLubanLayout / useLubanDrives / useLubanTags */
export function useLubanView(): LubanViewContextValue {
  const layout = useLubanLayout();
  const { drives } = useLubanDrives();
  const { tags, activeTagId, setActiveTagId, toggleActiveTag, tagFilterState, refreshActiveTag } =
    useLubanTags();

  return useMemo<LubanViewContextValue>(
    () => ({
      ...layout,
      drives,
      tags,
      activeTagId,
      setActiveTagId,
      toggleActiveTag,
      tagFilterState,
      refreshActiveTag,
    }),
    [
      layout,
      drives,
      tags,
      activeTagId,
      setActiveTagId,
      toggleActiveTag,
      tagFilterState,
      refreshActiveTag,
    ]
  );
}

/** 获取并切换当前实例的视图模式（支持受控与非受控） */
export function useFinderViewMode(): [LubanViewMode, (mode: LubanViewMode) => void] {
  const { viewMode, setViewMode } = useLubanLayout();
  return [viewMode, setViewMode];
}
