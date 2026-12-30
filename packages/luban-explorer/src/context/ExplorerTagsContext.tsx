import { type FileItem, selectChildren } from "@win-explorer/core";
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
import { useExplorerError } from "../errors/ExplorerErrorContext";
import { asFinderError, describeErrorReason } from "../errors/messages";
import { type LubanExplorerAdapter, type LubanTagItem, getLubanMeta } from "../types";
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

export interface ExplorerTagsContextValue {
  hasTags: boolean;
  tags: LubanTagItem[];
  activeTagId: string | null;
  setActiveTagId: (tagId: string | null) => void;
  toggleActiveTag: (tagId: string) => void;
  tagFilterState: LubanTagFilterState;
  refreshActiveTag: () => void;
}

const ExplorerTagsContext = createContext<ExplorerTagsContextValue | null>(null);

export interface ExplorerTagsProviderProps {
  tagsApi?: LubanExplorerAdapter["tags"];
  children: ReactNode;
}

/**
 * 独立管理左侧“标签”可选扩展与按标签筛选状态。
 * 拆分后，标签加载中/加载完成不会牵动命令栏、导航栏等无关组件重新渲染。
 */
export function ExplorerTagsProvider({ tagsApi, children }: ExplorerTagsProviderProps) {
  const storeApi = useFinderStoreApi();
  const mutationSeq = useFinderMutationSeq();
  const reportError = useExplorerError();
  const showHidden = useFinderStore((s) => s.showHidden);
  const currentPath = useFinderStore((s) => s.currentPath);
  const currentDirItems = useFinderStore((s) => selectChildren(s, s.currentPath));

  const [tags, setTags] = useState<LubanTagItem[]>([]);
  const [activeTagId, setActiveTagIdState] = useState<string | null>(null);
  const [tagRefreshSeq, setTagRefreshSeq] = useState(0);
  const [rawTagFilter, setRawTagFilter] = useState<LubanTagFilterState>(IDLE_TAG_FILTER);
  const lastPathRef = useRef(currentPath);

  // 加载标签列表（仅当传入 tagsApi 时请求，并随通用变更信号重拉）
  useEffect(() => {
    if (!tagsApi) {
      setTags([]);
      return;
    }
    void mutationSeq;
    let cancelled = false;
    void tagsApi
      .list()
      .then((list) => {
        if (!cancelled) setTags(list);
      })
      .catch((error) => {
        if (cancelled) return;
        setTags([]);
        reportError(error, {
          operation: "tagsList",
          locationId: storeApi.getState().currentLocationId,
          paths: [],
        });
      });
    return () => {
      cancelled = true;
    };
  }, [tagsApi, mutationSeq, reportError, storeApi]);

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

  const tagFilterState = useMemo<LubanTagFilterState>(() => {
    if (!activeTagId) return IDLE_TAG_FILTER;
    const source: LubanTagFilterState = listFilesByTag
      ? rawTagFilter
      : {
          status: "loaded",
          items: currentDirItems.filter((item) => {
            const meta = getLubanMeta(item);
            return Boolean(meta?.tagIds?.includes(activeTagId));
          }),
        };
    if (source.status !== "loaded") return source;
    const items = showHidden ? source.items : source.items.filter((item) => !isLubanHidden(item));
    return { ...source, items };
  }, [activeTagId, listFilesByTag, rawTagFilter, currentDirItems, showHidden]);

  const value = useMemo<ExplorerTagsContextValue>(
    () => ({
      hasTags: Boolean(tagsApi),
      tags,
      activeTagId,
      setActiveTagId,
      toggleActiveTag,
      tagFilterState,
      refreshActiveTag,
    }),
    [tagsApi, tags, activeTagId, setActiveTagId, toggleActiveTag, tagFilterState, refreshActiveTag]
  );

  return <ExplorerTagsContext.Provider value={value}>{children}</ExplorerTagsContext.Provider>;
}

/** 订阅标签列表与当前标签筛选状态（与视图布局、磁盘状态隔离） */
export function useLubanTags(): ExplorerTagsContextValue {
  const ctx = useContext(ExplorerTagsContext);
  if (!ctx) {
    throw new Error("useLubanTags 必须在 <FinderProvider> 内使用");
  }
  return ctx;
}
