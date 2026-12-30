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
  isHiddenItem,
  useExplorerAdapter,
  useFinderMutationSeq,
  useFinderStore,
  useFinderStoreApi,
} from "./FinderStoreContext";

interface TagFilterState {
  status: "idle" | "loading" | "loaded" | "error";
  items: FileItem[];
  error?: string;
}

export interface ExplorerTagsContextValue {
  hasTags: boolean;
  tags: LubanTagItem[];
  activeTagId: string | null;
  setActiveTagId: React.Dispatch<React.SetStateAction<string | null>>;
  toggleActiveTag: (tagId: string) => void;
  tagFilterState: TagFilterState;
  refreshActiveTag: () => void;
}

export interface ExplorerTagsProviderProps {
  children: ReactNode;
}

type TagsAdapter = LubanExplorerAdapter["tags"];

const IDLE_TAG_FILTER: TagFilterState = { status: "idle", items: [] };

const ExplorerTagsContext = createContext<ExplorerTagsContextValue | null>(null);

/**
 * 加载左侧的标签列表。
 * 只有在接入了 `adapter.tags` 时才会发起请求，每当文件发生变化时会自动重新拉取。
 */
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

/**
 * 通过 `adapter.tags.listFilesByTag` 从远端拉取指定标签下的跨目录文件列表。
 */
function useRemoteTagFilter(
  tagsApi: TagsAdapter,
  activeTagId: string | null,
  refreshSeq: number,
  mutationSeq: number
): TagFilterState {
  const storeApi = useFinderStoreApi();
  const reportError = useExplorerError();
  const [filterState, setFilterState] = useState<TagFilterState>(IDLE_TAG_FILTER);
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

/**
 * 单独管理左侧的标签列表和标签筛选状态。
 * 把它独立成一个 Provider，是为了在标签数据加载或切换时，避免触发命令栏、导航栏等无关区域重新渲染。
 */
export function ExplorerTagsProvider({ children }: ExplorerTagsProviderProps) {
  const { tags: tagsApi } = useExplorerAdapter();
  const mutationSeq = useFinderMutationSeq();
  const showHidden = useFinderStore((state) => state.showHidden);
  const currentPath = useFinderStore((state) => state.currentPath);
  const currentDirItems = useFinderStore((state) => selectChildren(state, state.currentPath));

  const [activeTagId, setActiveTagId] = useState<string | null>(null);
  const [refreshSeq, setRefreshSeq] = useState(0);
  const lastPathRef = useRef(currentPath);

  // 切换目录时退出标签筛选。
  useEffect(() => {
    if (lastPathRef.current === currentPath) return;
    lastPathRef.current = currentPath;
    setActiveTagId(null);
  }, [currentPath]);

  const toggleActiveTag = useCallback((tagId: string) => {
    setActiveTagId((prev) => (prev === tagId ? null : tagId));
  }, []);

  const refreshActiveTag = useCallback(() => {
    setRefreshSeq((seq) => seq + 1);
  }, []);

  const tags = useTagList(tagsApi, mutationSeq);
  const remoteTagFilter = useRemoteTagFilter(tagsApi, activeTagId, refreshSeq, mutationSeq);

  const tagFilterState = useMemo<TagFilterState>(() => {
    if (!activeTagId) return IDLE_TAG_FILTER;

    // 优先使用跨目录筛选结果。适配器未提供该接口时，只筛选当前目录。
    const source: TagFilterState = tagsApi?.listFilesByTag
      ? remoteTagFilter
      : {
          status: "loaded",
          items: currentDirItems.filter((item) =>
            getLubanMeta(item)?.tagIds?.includes(activeTagId)
          ),
        };

    if (source.status !== "loaded" || showHidden) return source;
    return { ...source, items: source.items.filter((item) => !isHiddenItem(item)) };
  }, [activeTagId, tagsApi?.listFilesByTag, remoteTagFilter, currentDirItems, showHidden]);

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
    [tagsApi, tags, activeTagId, toggleActiveTag, tagFilterState, refreshActiveTag]
  );

  return <ExplorerTagsContext.Provider value={value}>{children}</ExplorerTagsContext.Provider>;
}

/**
 * 读取标签列表和当前的标签筛选状态。
 * 它与视图布局状态相互独立，适合只需要标签数据的组件使用。
 */
export function useExplorerTags(): ExplorerTagsContextValue {
  const tagsContext = useContext(ExplorerTagsContext);
  if (!tagsContext) {
    throw new Error("useExplorerTags 必须在 <FinderProvider> 内使用");
  }
  return tagsContext;
}
