import { type FileItem, selectChildren } from "@win-explorer/core";
import { useIsomorphicLayoutEffect } from "@win-explorer/ui/luban";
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
import { useReportError } from "../errors/ExplorerErrorContext";
import { asFinderError, describeErrorReason } from "../errors/messages";
import type {
  LubanDriveInfo,
  LubanExplorerAdapter,
  LubanFileMeta,
  LubanLayoutMode,
  LubanTagItem,
  LubanViewMode,
} from "../types";
import {
  isLubanHidden,
  useFinderMutationSeq,
  useFinderStore,
  useFinderStoreApi,
} from "./FinderStoreContext";

export interface LubanTagFilterState {
  status: "idle" | "loading" | "loaded" | "error";
  items: FileItem[];
  error?: string;
}

const IDLE_TAG_FILTER: LubanTagFilterState = { status: "idle", items: [] };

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

export interface LubanViewContextValue {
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
  drives: LubanDriveInfo[];
  tags: LubanTagItem[];
  activeTagId: string | null;
  setActiveTagId: (tagId: string | null) => void;
  toggleActiveTag: (tagId: string) => void;
  tagFilterState: LubanTagFilterState;
  refreshActiveTag: () => void;
}

const ExplorerViewContext = createContext<LubanViewContextValue | null>(null);

/**
 * 管理单个 LUBAN 文件管理器实例的视图展示态、面板开关、隐藏文件桥接及侧栏扩展数据（磁盘与标签）。
 *
 * - `showHidden` 单一数据源仍在 core store 中，这里仅作读写桥接。
 * - 当 `activeTagId` 选中时，优先调用 `lubanAdapter.tags.listFilesByTag`，否则回退过滤当前目录已加载条目。
 * - 目录路径切换时自动退出标签筛选态。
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
  const mutationSeq = useFinderMutationSeq();
  const reportError = useReportError();
  const showHidden = useFinderStore((s) => s.showHidden);
  const currentPath = useFinderStore((s) => s.currentPath);
  const currentDirItems = useFinderStore((s) => selectChildren(s, s.currentPath));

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

  // 异步加载磁盘列表与标签列表
  const [drives, setDrives] = useState<LubanDriveInfo[]>([]);
  const [tags, setTags] = useState<LubanTagItem[]>([]);
  const drivesApi = lubanAdapter?.drives;
  const tagsApi = lubanAdapter?.tags;

  useEffect(() => {
    if (!drivesApi) {
      setDrives([]);
      return;
    }
    // 监听通用文件变更信号：仅当接入磁盘扩展时按需重新拉取容量
    void mutationSeq;
    let cancelled = false;
    void drivesApi
      .list()
      .then((list) => {
        if (!cancelled) setDrives(list);
      })
      .catch(() => {
        if (!cancelled) setDrives([]);
      });
    return () => {
      cancelled = true;
    };
  }, [drivesApi, mutationSeq]);

  useEffect(() => {
    if (!tagsApi) {
      setTags([]);
      return;
    }
    // 监听通用文件变更信号：仅当接入标签扩展时按需重新拉取计数与列表
    void mutationSeq;
    let cancelled = false;
    void tagsApi
      .list()
      .then((list) => {
        if (!cancelled) setTags(list);
      })
      .catch(() => {
        if (!cancelled) setTags([]);
      });
    return () => {
      cancelled = true;
    };
  }, [tagsApi, mutationSeq]);

  // 标签筛选状态
  const [activeTagId, setActiveTagIdState] = useState<string | null>(null);
  const [tagRefreshSeq, setTagRefreshSeq] = useState(0);
  const [rawTagFilter, setRawTagFilter] = useState<LubanTagFilterState>(IDLE_TAG_FILTER);
  const lastPathRef = useRef(currentPath);

  // 当前目录发生变化时自动清空标签筛选
  useEffect(() => {
    if (lastPathRef.current !== currentPath) {
      lastPathRef.current = currentPath;
      setActiveTagIdState(null);
    }
  }, [currentPath]);

  const setActiveTagId = useCallback((tagId: string | null) => {
    setActiveTagIdState(tagId);
  }, []);

  const toggleActiveTag = useCallback((tagId: string) => {
    setActiveTagIdState((prev) => (prev === tagId ? null : tagId));
  }, []);

  const refreshActiveTag = useCallback(() => {
    setTagRefreshSeq((seq) => seq + 1);
  }, []);

  // 如果标签适配器支持 listFilesByTag，则按 AbortController 请求远端/扩展列表
  const listFilesByTag = tagsApi?.listFilesByTag;
  useEffect(() => {
    if (!activeTagId || !listFilesByTag) {
      setRawTagFilter(IDLE_TAG_FILTER);
      return;
    }
    // 消费刷新序号与通用文件变更信号，支持手动刷新及文件操作后自动重拉
    void tagRefreshSeq;
    void mutationSeq;
    const controller = new AbortController();
    setRawTagFilter({ status: "loading", items: [] });

    void listFilesByTag
      .call(tagsApi, activeTagId, { signal: controller.signal })
      .then((items) => {
        if (controller.signal.aborted) return;
        setRawTagFilter({ status: "loaded", items });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        const finderError = asFinderError(error);
        if (finderError.code === "aborted") return;
        const reason = describeErrorReason(finderError, "tagFilter");
        setRawTagFilter({ status: "error", items: [], error: reason });
        reportError(finderError, {
          operation: "tagFilter",
          locationId: storeApi.getState().currentLocationId,
          paths: [storeApi.getState().currentPath],
        });
      });

    return () => {
      controller.abort();
    };
  }, [activeTagId, listFilesByTag, tagsApi, tagRefreshSeq, mutationSeq, reportError, storeApi]);

  // 根据 showHidden 过滤标签结果；无 listFilesByTag 时回退过滤当前目录已加载条目
  const tagFilterState = useMemo<LubanTagFilterState>(() => {
    if (!activeTagId) return IDLE_TAG_FILTER;
    const source: LubanTagFilterState = listFilesByTag
      ? rawTagFilter
      : {
          status: "loaded",
          items: currentDirItems.filter((item) => {
            const meta = item.meta as LubanFileMeta | undefined;
            return Boolean(meta?.tagIds?.includes(activeTagId));
          }),
        };
    if (source.status !== "loaded") return source;
    const items = showHidden ? source.items : source.items.filter((item) => !isLubanHidden(item));
    return { ...source, items };
  }, [activeTagId, listFilesByTag, rawTagFilter, currentDirItems, showHidden]);

  const contextValue = useMemo<LubanViewContextValue>(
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
      drives,
      tags,
      activeTagId,
      setActiveTagId,
      toggleActiveTag,
      tagFilterState,
      refreshActiveTag,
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
      drives,
      tags,
      activeTagId,
      setActiveTagId,
      toggleActiveTag,
      tagFilterState,
      refreshActiveTag,
    ]
  );

  return (
    <ExplorerViewContext.Provider value={contextValue}>{children}</ExplorerViewContext.Provider>
  );
}

/** 获取 LUBAN 实例完整的视图、面板与侧栏扩展状态 */
export function useLubanView(): LubanViewContextValue {
  const ctx = useContext(ExplorerViewContext);
  if (!ctx) {
    throw new Error("useLubanView 必须在 <FinderProvider> 内使用");
  }
  return ctx;
}

/** 获取并切换当前实例的视图模式（支持受控与非受控） */
export function useFinderViewMode(): [LubanViewMode, (mode: LubanViewMode) => void] {
  const { viewMode, setViewMode } = useLubanView();
  return [viewMode, setViewMode];
}
