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
import type { LubanViewMode } from "../types";
import { useFinderStore, useFinderStoreApi } from "./FinderStoreContext";

export interface ExplorerViewProviderProps {
  /** 首次打开时是否展开左侧边栏，默认收起（`false`）。 */
  defaultSidebarOpen?: boolean;
  /** 首次打开时是否展开右侧预览面板，默认收起（`false`）。 */
  defaultPreviewOpen?: boolean;
  /** 首次打开时的默认视图模式，默认为 `"large-icons"`。 */
  defaultViewMode?: LubanViewMode;
  /** 当视图模式发生变化时触发的回调。 */
  onViewModeChange?: (mode: LubanViewMode) => void;
  children: ReactNode;
}

/**
 * 视图布局相关的状态与操作（包含视图模式、面板开关和隐藏文件设置）。
 */
export interface ExplorerLayoutContextValue {
  viewMode: LubanViewMode;
  setViewMode: (mode: LubanViewMode) => void;
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  previewOpen: boolean;
  togglePreview: () => void;
  showHidden: boolean;
  setShowHidden: (show: boolean) => void;
}

const ExplorerLayoutContext = createContext<ExplorerLayoutContextValue | null>(null);

/** 管理视图模式，并在切换时通知外部回调，同时保持 `setViewMode` 引用稳定。 */
function useViewModeState(
  defaultViewMode: LubanViewMode,
  onViewModeChange?: (mode: LubanViewMode) => void
) {
  const [viewMode, setViewModeState] = useState<LubanViewMode>(defaultViewMode);
  const currentViewModeRef = useRef(viewMode);
  const onViewModeChangeRef = useRef(onViewModeChange);

  useIsomorphicLayoutEffect(() => {
    currentViewModeRef.current = viewMode;
    onViewModeChangeRef.current = onViewModeChange;
  }, [viewMode, onViewModeChange]);

  const setViewMode = useCallback((nextMode: LubanViewMode) => {
    if (nextMode === currentViewModeRef.current) return;
    currentViewModeRef.current = nextMode;
    setViewModeState(nextMode);
    onViewModeChangeRef.current?.(nextMode);
  }, []);

  return [viewMode, setViewMode] as const;
}

/** 管理一个简单的开关状态，额外提供一个引用稳定的 `toggle` 方法。 */
function useToggleState(initialValue: boolean) {
  const [isOpen, setIsOpen] = useState<boolean>(initialValue);
  const toggle = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);
  return [isOpen, toggle] as const;
}

/** 读取并修改核心 store 中的“显示隐藏文件”开关。 */
function useShowHiddenState() {
  const storeApi = useFinderStoreApi();
  const showHidden = useFinderStore((state) => state.showHidden);

  const setShowHidden = useCallback(
    (next: boolean) => {
      storeApi.getState().setShowHidden(next);
    },
    [storeApi]
  );

  return { showHidden, setShowHidden };
}

/**
 * 为当前文件管理器提供视图布局状态（视图模式、侧边栏/预览面板开关、隐藏文件设置）。
 */
export function ExplorerViewProvider({
  defaultSidebarOpen = false,
  defaultPreviewOpen = false,
  defaultViewMode = "large-icons",
  onViewModeChange,
  children,
}: ExplorerViewProviderProps) {
  const [viewMode, setViewMode] = useViewModeState(defaultViewMode, onViewModeChange);
  const [sidebarOpen, toggleSidebar] = useToggleState(defaultSidebarOpen);
  const [previewOpen, togglePreview] = useToggleState(defaultPreviewOpen);
  const { showHidden, setShowHidden } = useShowHiddenState();

  const layoutValue = useMemo<ExplorerLayoutContextValue>(
    () => ({
      viewMode,
      setViewMode,
      sidebarOpen,
      toggleSidebar,
      previewOpen,
      togglePreview,
      showHidden,
      setShowHidden,
    }),
    [
      viewMode,
      setViewMode,
      sidebarOpen,
      toggleSidebar,
      previewOpen,
      togglePreview,
      showHidden,
      setShowHidden,
    ]
  );

  return (
    <ExplorerLayoutContext.Provider value={layoutValue}>{children}</ExplorerLayoutContext.Provider>
  );
}

/**
 * 读取视图模式、面板开关和隐藏文件状态。
 */
export function useExplorerLayout(): ExplorerLayoutContextValue {
  const layout = useContext(ExplorerLayoutContext);
  if (!layout) {
    throw new Error("useExplorerLayout 必须在 <FinderProvider> 内使用");
  }
  return layout;
}
