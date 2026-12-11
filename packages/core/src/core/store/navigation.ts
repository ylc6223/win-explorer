import { getCapabilities } from "../capabilities.js";
import { normalizePath } from "../path.js";
import type { Location } from "../types.js";
import type { CacheActions } from "./cache.js";
import { adapterFor, deferInvalidation, hasPendingOperationsFor, locationOf } from "./context.js";
import type { GetState, SetState, StoreContext } from "./context.js";
import { cancelSearch } from "./search.js";
import { EMPTY_SEARCH } from "./state.js";
import type { HistoryEntry } from "./state.js";

/** 导航与挂载位置管理动作接口 */
export interface NavigationActions {
  /** 导航到指定目录（可选切换位置或以替换模式更新历史栈） */
  navigate(path: string, opts?: { locationId?: string; replace?: boolean }): Promise<void>;
  /** 后退到上一个历史记录 */
  goBack(): Promise<void>;
  /** 前进到下一个历史记录 */
  goForward(): Promise<void>;
  /** 强制重新加载当前目录，不影响导航历史与当前选区 */
  refresh(): Promise<void>;
  /** 切换到指定挂载位置并进入其根路径 */
  setLocation(locationId: string): Promise<void>;
  /** 整体替换挂载位置列表（例如外部 Provider 属性变更时同步） */
  setLocations(locations: Location[]): Promise<void>;
}

/** 内部访问模式：压栈、替换当前记录或回放历史记录 */
type VisitMode = "push" | "replace" | "replay";

/** 订阅当前位置适配器的文件变更监听（会先自动取消旧订阅） */
export function subscribeWatch(get: GetState, ctx: StoreContext, cache: CacheActions): void {
  ctx.watchUnsub?.();
  ctx.watchUnsub = undefined;
  const state = get();
  const adapter = adapterFor(state);
  if (!adapter.watch) return;
  const locationId = state.currentLocationId;
  ctx.watchUnsub = adapter.watch((event) => {
    const current = get();
    if (current.currentLocationId !== locationId) return;
    const path = normalizePath(event.path);
    // 同盘有写操作在途时，操作结束会自行修补缓存；此时立即重载可能先于选中态/展开态重定向提交旧数据
    if (hasPendingOperationsFor(current, locationId)) {
      deferInvalidation(ctx, locationId, [path]);
      return;
    }
    cache.invalidate([path], locationId);
  });
}

/** 创建导航与挂载位置动作集合 */
export function createNavigationActions(
  set: SetState,
  get: GetState,
  ctx: StoreContext,
  cache: CacheActions
): NavigationActions {
  const visit = (entry: HistoryEntry, mode: VisitMode): Promise<void> => {
    const state = get();
    const locationChanged = entry.locationId !== state.currentLocationId;
    set((s) => {
      let history = s.history;
      if (mode === "push") {
        const entries = [...s.history.entries.slice(0, s.history.index + 1), entry];
        history = { entries, index: entries.length - 1 };
      } else if (mode === "replace") {
        const entries = [...s.history.entries];
        entries[s.history.index] = entry;
        history = { entries, index: s.history.index };
      }
      return {
        currentPath: entry.path,
        currentLocationId: entry.locationId,
        capabilities: locationChanged
          ? getCapabilities(adapterFor(s, entry.locationId))
          : s.capabilities,
        history,
        selectedPaths: new Set<string>(),
        anchorPath: null,
        focusedPath: null,
        editingPath: null,
        search: EMPTY_SEARCH,
      };
    });
    cancelSearch(ctx);
    if (locationChanged) {
      subscribeWatch(get, ctx, cache);
    }
    return cache.loadDirectory(entry.path);
  };

  return {
    navigate: (path, opts = {}) => {
      const state = get();
      const locationId = opts.locationId ?? state.currentLocationId;
      locationOf(state, locationId);
      return visit({ locationId, path: normalizePath(path) }, opts.replace ? "replace" : "push");
    },

    goBack: () => {
      const { history } = get();
      if (history.index <= 0) return Promise.resolve();
      const index = history.index - 1;
      const entry = history.entries[index] as HistoryEntry;
      set({ history: { ...history, index } });
      return visit(entry, "replay");
    },

    goForward: () => {
      const { history } = get();
      if (history.index >= history.entries.length - 1) {
        return Promise.resolve();
      }
      const index = history.index + 1;
      const entry = history.entries[index] as HistoryEntry;
      set({ history: { ...history, index } });
      return visit(entry, "replay");
    },

    refresh: () => cache.loadDirectory(get().currentPath, { force: true }),

    setLocation: (locationId) => {
      const location = locationOf(get(), locationId);
      return visit({ locationId, path: normalizePath(location.rootPath ?? "/") }, "push");
    },

    setLocations: (locations) => {
      const state = get();
      const ids = new Set(locations.map((l) => l.id));
      const cacheCopy = { ...state.cache };
      for (const id of Object.keys(cacheCopy)) {
        if (!ids.has(id)) {
          delete cacheCopy[id];
          ctx.deferredInvalidations.delete(id);
        }
      }
      for (const id of ctx.deferredInvalidations.keys()) {
        if (!ids.has(id)) ctx.deferredInvalidations.delete(id);
      }
      const entries = state.history.entries.filter((e) => ids.has(e.locationId));
      const index = Math.min(state.history.index, Math.max(0, entries.length - 1));
      set({ locations, cache: cacheCopy });
      const first = locations[0];
      if (!first) return Promise.resolve();
      if (!ids.has(state.currentLocationId)) {
        set({ history: { entries, index } });
        return visit(
          { locationId: first.id, path: normalizePath(first.rootPath ?? "/") },
          entries.length === 0 ? "push" : "replace"
        );
      }
      // 位置 ID 未变但适配器实例已更换：清空该位置缓存并重新加载
      const current = locationOf(state);
      const next = locations.find((l) => l.id === current.id);
      if (next && next.adapter !== current.adapter) {
        ctx.deferredInvalidations.delete(current.id);
        set({
          cache: {
            ...cacheCopy,
            [current.id]: { entries: {}, directories: {} },
          },
          capabilities: getCapabilities(next.adapter),
          selectedPaths: new Set<string>(),
          anchorPath: null,
          focusedPath: null,
          expandedPaths: new Set<string>(),
        });
        subscribeWatch(get, ctx, cache);
        return cache.loadDirectory(state.currentPath, { force: true });
      }
      set({ history: { entries, index } });
      return Promise.resolve();
    },
  };
}
