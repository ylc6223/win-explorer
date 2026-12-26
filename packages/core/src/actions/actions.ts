import type { FinderConfig } from "../core/config.js";
import { dirname, isRoot } from "../core/path.js";
import { selectCanGoBack, selectCanGoForward, selectHasMore } from "../core/selectors.js";
import type { FinderStoreApi } from "../core/store/createFinderStore.js";
import type { FinderState } from "../core/store/state.js";

/** 文件管理器内置标准动作名称 */
export type FinderActionName =
  | "back"
  | "forward"
  | "up"
  | "refresh"
  | "open"
  | "newFile"
  | "newFolder"
  | "rename"
  | "delete"
  | "copy"
  | "cut"
  | "paste"
  | "selectAll"
  | "clearSelection"
  | "loadMore";

/** 动作调用上下文 */
export interface ActionContext {
  /** 显式指定的目标路径列表，优先级最高（例如外部代码要删除指定的几个文件） */
  targets?: readonly string[];
  /** 动作指向的目标条目路径（例如右键菜单所在项）；省略时默认作用于当前选区 */
  targetPath?: string | null;
}

/** 单个标准动作的定义（包含可用性判定与执行函数） */
export interface FinderActionDef {
  /** 判断该动作在当前状态与上下文下是否可用 */
  isEnabled(state: FinderState, config: FinderConfig, ctx: ActionContext): boolean;
  /** 执行该动作 */
  run(store: FinderStoreApi, config: FinderConfig, ctx: ActionContext): unknown;
}

/**
 * 计算动作实际作用的路径列表：
 * 1. 传了 `targets` 就只作用于它；
 * 2. 右键目标不在当前选区内时只作用于该目标，否则作用于当前选区。
 */
export function actionTargets(state: FinderState, ctx: ActionContext): string[] {
  if (ctx.targets && ctx.targets.length > 0) return [...ctx.targets];
  const target = ctx.targetPath ?? undefined;
  if (target && !state.selectedPaths.has(target)) return [target];
  if (state.selectedPaths.size > 0) return [...state.selectedPaths];
  return target ? [target] : [];
}

/** 从当前位置缓存中按路径查找条目 */
const entry = (state: FinderState, path: string) =>
  state.cache[state.currentLocationId]?.entries[path];

/** 检查条目是否允许重命名（缺省视为允许） */
const canRenameItem = (state: FinderState, path: string): boolean =>
  entry(state, path)?.permissions?.canRename !== false;

/** 检查条目是否允许删除或移出（缺省视为允许） */
const canDeleteItem = (state: FinderState, path: string): boolean =>
  entry(state, path)?.permissions?.canDelete !== false;

/** 检查目录是否允许写入（缺省视为允许） */
const canWriteDir = (state: FinderState, dirPath: string): boolean =>
  entry(state, dirPath)?.permissions?.canWrite !== false;

/** 所有内置标准动作的注册表 */
export const finderActions: Record<FinderActionName, FinderActionDef> = {
  back: {
    isEnabled: (s) => selectCanGoBack(s),
    run: (store) => store.getState().goBack(),
  },
  forward: {
    isEnabled: (s) => selectCanGoForward(s),
    run: (store) => store.getState().goForward(),
  },
  up: {
    isEnabled: (s) => !isRoot(s.currentPath),
    run: (store) => store.getState().navigate(dirname(store.getState().currentPath)),
  },
  refresh: {
    isEnabled: () => true,
    run: (store) => store.getState().refresh(),
  },
  open: {
    isEnabled: (s, config, ctx) => {
      const targets = actionTargets(s, ctx);
      if (targets.length !== 1) return false;
      const item = entry(s, targets[0] as string);
      if (!item) return false;
      return item.kind === "directory" || Boolean(config.onOpen);
    },
    run: async (store, config, ctx) => {
      const state = store.getState();
      const path = actionTargets(state, ctx)[0];
      const item = path ? entry(state, path) : undefined;
      if (!item) return;
      if (item.kind === "directory") {
        await state.navigate(item.path);
        return;
      }
      config.onOpen?.(item);
    },
  },
  newFile: {
    isEnabled: (s) => s.capabilities.createFile && canWriteDir(s, s.currentPath),
    run: async (store) => {
      const item = await store.getState().createFile();
      store.getState().selectSingle(item.path);
      store.getState().startEditing(item.path);
    },
  },
  newFolder: {
    isEnabled: (s) => s.capabilities.createDirectory && canWriteDir(s, s.currentPath),
    run: async (store) => {
      const item = await store.getState().createDirectory();
      store.getState().selectSingle(item.path);
      store.getState().startEditing(item.path);
    },
  },
  rename: {
    isEnabled: (s, _c, ctx) => {
      if (!s.capabilities.move) return false;
      const targets = actionTargets(s, ctx);
      return targets.length === 1 && canRenameItem(s, targets[0] as string);
    },
    run: (store, _c, ctx) => {
      const path = actionTargets(store.getState(), ctx)[0];
      if (path) store.getState().startEditing(path);
    },
  },
  delete: {
    isEnabled: (s, _c, ctx) => {
      if (!s.capabilities.delete) return false;
      const targets = actionTargets(s, ctx);
      return targets.length > 0 && targets.every((path) => canDeleteItem(s, path));
    },
    run: (store, _c, ctx) => store.getState().deleteItems(actionTargets(store.getState(), ctx)),
  },
  copy: {
    isEnabled: (s, _c, ctx) => actionTargets(s, ctx).length > 0,
    run: (store, _c, ctx) => {
      store.getState().copyToClipboard(actionTargets(store.getState(), ctx));
    },
  },
  cut: {
    isEnabled: (s, _c, ctx) => {
      if (!s.capabilities.move) return false;
      const targets = actionTargets(s, ctx);
      return targets.length > 0 && targets.every((path) => canDeleteItem(s, path));
    },
    run: (store, _c, ctx) => {
      store.getState().cutToClipboard(actionTargets(store.getState(), ctx));
    },
  },
  paste: {
    isEnabled: (s, _c, ctx) => {
      const clipboard = s.clipboard;
      if (!clipboard || clipboard.paths.length === 0) return false;
      if (clipboard.locationId !== s.currentLocationId) return false;
      const hasCap = clipboard.mode === "copy" ? s.capabilities.copy : s.capabilities.move;
      if (!hasCap) return false;
      const target = ctx.targetPath ? entry(s, ctx.targetPath) : undefined;
      const dest = target?.kind === "directory" ? target.path : s.currentPath;
      return canWriteDir(s, dest);
    },
    run: (store, _c, ctx) => {
      const state = store.getState();
      const target = ctx.targetPath ? entry(state, ctx.targetPath) : undefined;
      const dest = target?.kind === "directory" ? target.path : state.currentPath;
      return state.paste(dest);
    },
  },
  selectAll: {
    isEnabled: (s, config) =>
      config.selectionMode === "multiple" &&
      (s.cache[s.currentLocationId]?.directories[s.currentPath]?.paths.length ?? 0) > 0,
    run: (store) => {
      store.getState().selectAll();
    },
  },
  clearSelection: {
    isEnabled: (s) => s.selectedPaths.size > 0,
    run: (store) => {
      store.getState().clearSelection();
    },
  },
  loadMore: {
    isEnabled: (s) => selectHasMore(s),
    run: (store) => store.getState().loadMore(store.getState().currentPath),
  },
};

/** 所有内置标准动作名称列表 */
export const FINDER_ACTION_NAMES = Object.keys(finderActions) as FinderActionName[];
