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
  useExplorerAdapter,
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
  children: ReactNode;
}

type TagsAdapter = LubanExplorerAdapter["tags"];

/** 加载左侧标签列表；仅在接入 `adapter.tags` 时请求，并在文件变更后自动刷新。 */
function useTagList(tagsApi: TagsAdapter, mutationSeq: number): LubanTagItem[] {
  const storeApi = useFinderStoreApi();
  const reportError = useExplorerError();
  const [tags, setTags] = useState<LubanTagItem[]>([]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: mutationSeq 递增表示文件发生写操作，需要重新拉取最新标签计数
  useEffect(() => {
    if (!tagsApi) {
      setTags([]);
      return;
    }
    let cancelled = false;
    const api = tagsApi;

    async function loadTags() {
      try {
        const list = await api.list();
        if (!cancelled) setTags(list);
      } catch (error) {
        if (cancelled) return;
        setTags([]);
        reportError(error, {
          operation: "tagsList",
          locationId: storeApi.getState().currentLocationId,
          paths: [],
        });
      }
    }

    loadTags();
    return () => {
      cancelled = true;
    };
  }, [tagsApi, mutationSeq, reportError, storeApi]);

  return tags;
}

/** 通过 `adapter.tags.listFilesByTag` 异步拉取指定标签下的跨目录文件列表。 */
function useRemoteTagFilter(
  tagsApi: TagsAdapter,
  activeTagId: string | null,
  refreshSeq: number,
  mutationSeq: number
): LubanTagFilterState {
  const storeApi = useFinderStoreApi();
  const reportError = useExplorerError();
  const [filterState, setFilterState] = useState<LubanTagFilterState>(IDLE_TAG_FILTER);
  const listFilesByTag = tagsApi?.listFilesByTag;

  // biome-ignore lint/correctness/useExhaustiveDependencies: refreshSeq（手动刷新）和 mutationSeq（文件写操作）变化时重新拉取筛选结果
  useEffect(() => {
    if (!activeTagId || !tagsApi || !listFilesByTag) {
      setFilterState(IDLE_TAG_FILTER);
      return;
    }
    const controller = new AbortController();
    const api = tagsApi;
    const fetchByTag = listFilesByTag;
    const tagId = activeTagId;
    setFilterState({ status: "loading", items: [] });

    async function loadTaggedFiles() {
      try {
        const items = await fetchByTag.call(api, tagId, {
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setFilterState({ status: "loaded", items });
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        const finderError = asFinderError(error);
        if (finderError.code === "aborted") return;
        const reason = describeErrorReason(finderError, "tagFilter");
        setFilterState({ status: "error", items: [], error: reason });
        reportError(finderError, {
          operation: "tagFilter",
          locationId: storeApi.getState().currentLocationId,
          paths: [storeApi.getState().currentPath],
        });
      }
    }

    loadTaggedFiles();
    return () => {
      controller.abort();
    };
  }, [activeTagId, listFilesByTag, tagsApi, refreshSeq, mutationSeq, reportError, storeApi]);

  return filterState;
}

/** 合并远端标签结果或当前目录回退结果，并按隐藏文件开关过滤。 */
function buildTagFilterState(params: {
  activeTagId: string | null;
  hasRemoteFilter: boolean;
  remoteState: LubanTagFilterState;
  currentDirItems: readonly FileItem[];
  showHidden: boolean;
}): LubanTagFilterState {
  const { activeTagId, hasRemoteFilter, remoteState, currentDirItems, showHidden } = params;
  if (!activeTagId) return IDLE_TAG_FILTER;

  const source: LubanTagFilterState = hasRemoteFilter
    ? remoteState
    : {
        status: "loaded",
        items: currentDirItems.filter((item) =>
          Boolean(getLubanMeta(item)?.tagIds?.includes(activeTagId))
        ),
      };

  if (source.status !== "loaded") return source;
  const items = showHidden ? source.items : source.items.filter((item) => !isLubanHidden(item));
  return { ...source, items };
}

/**
 * 独立管理左侧“标签”可选扩展与按标签筛选状态。
 * 拆分后，标签加载中/加载完成不会牵动命令栏、导航栏等无关组件重新渲染。
 */
export function ExplorerTagsProvider({ children }: ExplorerTagsProviderProps) {
  const { tags: tagsApi } = useExplorerAdapter();
  const mutationSeq = useFinderMutationSeq();
  const showHidden = useFinderStore((s) => s.showHidden);
  const currentPath = useFinderStore((s) => s.currentPath);
  const currentDirItems = useFinderStore((s) => selectChildren(s, s.currentPath));

  const [activeTagId, setActiveTagIdState] = useState<string | null>(null);
  const [refreshSeq, setRefreshSeq] = useState(0);
  const lastPathRef = useRef(currentPath);

  // 当前目录发生变化时自动退出标签筛选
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
    setRefreshSeq((seq) => seq + 1);
  }, []);

  const tags = useTagList(tagsApi, mutationSeq);
  const remoteTagFilter = useRemoteTagFilter(tagsApi, activeTagId, refreshSeq, mutationSeq);

  const tagFilterState = useMemo(
    () =>
      buildTagFilterState({
        activeTagId,
        hasRemoteFilter: Boolean(tagsApi?.listFilesByTag),
        remoteState: remoteTagFilter,
        currentDirItems,
        showHidden,
      }),
    [activeTagId, tagsApi?.listFilesByTag, remoteTagFilter, currentDirItems, showHidden]
  );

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

/** 订阅标签列表与当前标签筛选状态（与视图布局隔离） */
export function useExplorerTags(): ExplorerTagsContextValue {
  const ctx = useContext(ExplorerTagsContext);
  if (!ctx) {
    throw new Error("useExplorerTags 必须在 <FinderProvider> 内使用");
  }
  return ctx;
}
