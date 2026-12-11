import { normalizePath } from "../path.js";
import type { CacheActions } from "./cache.js";
import type { GetState, SetState } from "./context.js";

/** 目录树展开/折叠相关动作接口 */
export interface TreeActions {
  /** 整体替换已展开的目录集合，并自动加载新展开的目录 */
  setExpanded(paths: Iterable<string>): void;
  /** 展开指定目录并加载其子项 */
  expand(path: string): Promise<void>;
  /** 折叠指定目录 */
  collapse(path: string): void;
}

/** 创建目录树展开/折叠动作集合 */
export function createTreeActions(set: SetState, get: GetState, cache: CacheActions): TreeActions {
  return {
    setExpanded: (paths) => {
      const next = new Set([...paths].map(normalizePath));
      const previous = get().expandedPaths;
      set({ expandedPaths: next });
      for (const path of next) {
        if (!previous.has(path)) void cache.loadDirectory(path);
      }
    },
    expand: (path) => {
      const target = normalizePath(path);
      set((s) => ({ expandedPaths: new Set([...s.expandedPaths, target]) }));
      return cache.loadDirectory(target);
    },
    collapse: (path) => {
      const target = normalizePath(path);
      set((s) => {
        const next = new Set(s.expandedPaths);
        next.delete(target);
        return { expandedPaths: next };
      });
    },
  };
}
