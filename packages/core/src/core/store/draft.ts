import { closestIn, dirname, isSameOrAncestor, rebasePath } from "../path.js";
import type { FileItem } from "../types.js";
import type { DirectoryState, FinderState, LocationCache } from "./state.js";

/**
 * 文件写操作可能修改到的那部分状态的可变工作副本。
 * 所有辅助函数均为操作该草稿对象的纯逻辑，便于在不启动完整 Store 的情况下进行单元测试。
 */
export interface Draft {
  /** 条目缓存浅拷贝 */
  entries: Record<string, FileItem>;
  /** 目录缓存浅拷贝 */
  directories: Record<string, DirectoryState>;
  /** 选中路径集合拷贝 */
  selectedPaths: Set<string>;
  /** Shift 连选起点路径 */
  anchorPath: string | null;
  /** 当前键盘焦点路径 */
  focusedPath: string | null;
  /** 已展开目录集合拷贝 */
  expandedPaths: Set<string>;
  /** 当前重命名编辑态路径 */
  editingPath: string | null;
}

/** 基于当前位置缓存与 UI 交互状态创建一份可变草稿 */
export function createDraft(
  cache: LocationCache,
  view?: Pick<
    FinderState,
    "selectedPaths" | "expandedPaths" | "editingPath" | "anchorPath" | "focusedPath"
  >
): Draft {
  return {
    entries: { ...cache.entries },
    directories: { ...cache.directories },
    selectedPaths: new Set(view?.selectedPaths),
    anchorPath: view?.anchorPath ?? null,
    focusedPath: view?.focusedPath ?? null,
    expandedPaths: new Set(view?.expandedPaths),
    editingPath: view?.editingPath ?? null,
  };
}

/** 新增或覆盖一个条目，并在其父目录已加载时将其路径登记到父目录列表中 */
export function insertEntry(draft: Draft, item: FileItem): void {
  draft.entries[item.path] = item;
  const parent = dirname(item.path);
  const dir = draft.directories[parent];
  if (dir && dir.status !== "idle" && !dir.paths.includes(item.path)) {
    draft.directories[parent] = { ...dir, paths: [...dir.paths, item.path] };
  }
}

/**
 * 递归移除 `roots` 及其子树下的所有条目缓存、目录记录、选中态与展开态。
 * 单次遍历完成，复杂度为 O(entries * depth)。
 */
export function removeSubtrees(draft: Draft, roots: Iterable<string>): void {
  const removed = new Set(roots);
  if (removed.size === 0) return;
  for (const key of Object.keys(draft.entries)) {
    if (closestIn(removed, key)) delete draft.entries[key];
  }
  for (const key of Object.keys(draft.directories)) {
    if (closestIn(removed, key)) delete draft.directories[key];
  }
  const byParent = new Map<string, Set<string>>();
  for (const root of removed) {
    const parent = dirname(root);
    let set = byParent.get(parent);
    if (!set) {
      set = new Set();
      byParent.set(parent, set);
    }
    set.add(root);
  }
  for (const [parent, gone] of byParent) {
    const dir = draft.directories[parent];
    if (dir?.paths.some((p) => gone.has(p))) {
      draft.directories[parent] = {
        ...dir,
        paths: dir.paths.filter((p) => !gone.has(p)),
      };
    }
  }
  for (const p of draft.selectedPaths) {
    if (closestIn(removed, p)) draft.selectedPaths.delete(p);
  }
  if (draft.anchorPath && closestIn(removed, draft.anchorPath)) {
    draft.anchorPath = null;
  }
  if (draft.focusedPath && closestIn(removed, draft.focusedPath)) {
    draft.focusedPath = null;
  }
  for (const p of draft.expandedPaths) {
    if (closestIn(removed, p)) draft.expandedPaths.delete(p);
  }
  if (draft.editingPath && closestIn(removed, draft.editingPath)) {
    draft.editingPath = null;
  }
}

/**
 * 将每个移动源路径 `from` 及其子树下的所有缓存路径重定向到新路径。
 * `moves` 映射 `旧路径 -> 适配器返回的新条目`；选中态与展开态会自动跟随迁移。
 * 单次遍历完成，复杂度为 O(entries * depth)。
 */
export function moveSubtrees(draft: Draft, moves: ReadonlyMap<string, FileItem>): void {
  if (moves.size === 0) return;
  const rebase = (path: string): string | undefined => {
    const from = closestIn(moves, path);
    if (from === undefined) return undefined;
    return rebasePath(path, from, (moves.get(from) as FileItem).path);
  };

  const entries: Record<string, FileItem> = {};
  for (const [key, entry] of Object.entries(draft.entries)) {
    const to = rebase(key);
    if (to === undefined) {
      entries[key] = entry;
    } else if (!moves.has(key)) {
      entries[to] = {
        ...entry,
        path: to,
        name: to.slice(to.lastIndexOf("/") + 1),
      };
    }
  }
  for (const item of moves.values()) entries[item.path] = item;
  draft.entries = entries;

  const directories: Record<string, DirectoryState> = {};
  for (const [key, dir] of Object.entries(draft.directories)) {
    const to = rebase(key) ?? key;
    directories[to] = {
      ...dir,
      paths: dir.paths.filter((p) => !moves.has(p)).map((p) => rebase(p) ?? p),
    };
  }
  draft.directories = directories;

  for (const item of moves.values()) {
    const parent = dirname(item.path);
    const dir = draft.directories[parent];
    if (dir && dir.status !== "idle" && !dir.paths.includes(item.path)) {
      draft.directories[parent] = { ...dir, paths: [...dir.paths, item.path] };
    }
  }

  draft.selectedPaths = new Set([...draft.selectedPaths].map((p) => rebase(p) ?? p));
  if (draft.anchorPath) {
    draft.anchorPath = rebase(draft.anchorPath) ?? draft.anchorPath;
  }
  if (draft.focusedPath) {
    draft.focusedPath = rebase(draft.focusedPath) ?? draft.focusedPath;
  }
  draft.expandedPaths = new Set([...draft.expandedPaths].map((p) => rebase(p) ?? p));
  if (draft.editingPath) {
    const from = closestIn(moves, draft.editingPath);
    if (from !== undefined) draft.editingPath = null;
  }
}

/** 判断将 `source` 移动或复制到 `targetDir` 是否会造成自身嵌套自身的循环 */
export function isCircular(source: string, targetDir: string): boolean {
  return isSameOrAncestor(source, targetDir);
}
