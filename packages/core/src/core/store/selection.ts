import type { SelectionMode } from "../config.js";
import { createVisibleItemsSelector } from "../selectors.js";
import type { GetState, SetState } from "./context.js";

/** 显式设置选区时的可选参数 */
export interface SetSelectionOptions {
  /** 指定新的 Shift 连选起点路径 */
  anchorPath?: string | null;
  /** 指定新的键盘焦点路径 */
  focusedPath?: string | null;
}

/** 清空选区时的可选参数 */
export interface ClearSelectionOptions {
  /** 为 true 时保留当前键盘焦点项，仅清空选中集合与连选起点 */
  preserveFocus?: boolean;
}

/** 区间连选时的可选参数 */
export interface SelectRangeOptions {
  /** 为 true 时保留已有选中项并在其上追加区间（对应 Ctrl+Shift） */
  additive?: boolean;
}

/** 选区与焦点管理动作接口 */
export interface SelectionActions {
  /** 直接替换选中路径集合，并按需同步连选起点与焦点项 */
  setSelection(paths: Iterable<string>, opts?: SetSelectionOptions): void;
  /** 单击单选：仅选中该项，并同步设置连选起点与焦点项 */
  selectSingle(path: string): void;
  /** Ctrl/Cmd 单击或点击复选框：切换单项选中，并将连选起点与焦点项移至该项 */
  toggleSelection(path: string): void;
  /** Shift 连选：基于当前可见排序列表从 anchorPath 到 path 选中连续区间 */
  selectRange(path: string, opts?: SelectRangeOptions): void;
  /** 仅更新键盘焦点项，不修改当前选中集合与连选起点 */
  setFocusedPath(path: string | null): void;
  /** 清空当前选区 */
  clearSelection(opts?: ClearSelectionOptions): void;
  /** 选中当前目录中全部可见项 */
  selectAll(): void;
}

/**
 * 创建选区与焦点管理动作集合。
 * `single` / `none` 模式下改写会产生多选的动作，界面层的点击、键盘、框选因此不用各自判断。
 */
export function createSelectionActions(
  set: SetState,
  get: GetState,
  mode: SelectionMode = "multiple"
): SelectionActions {
  const actions = createMultipleSelectionActions(set, get);
  if (mode === "multiple") return actions;

  const focusOnly = (path: string | null) => {
    set({ selectedPaths: new Set(), anchorPath: null, focusedPath: path });
  };
  if (mode === "none") {
    return {
      ...actions,
      setSelection: (_paths, opts) => focusOnly(opts?.focusedPath ?? get().focusedPath),
      selectSingle: focusOnly,
      toggleSelection: focusOnly,
      selectRange: focusOnly,
      selectAll: () => {},
    };
  }
  return {
    ...actions,
    setSelection: (paths, opts) => {
      const list = [...paths];
      const keep =
        opts?.focusedPath && list.includes(opts.focusedPath) ? opts.focusedPath : list.at(-1);
      if (keep === undefined) {
        actions.setSelection([], opts);
        return;
      }
      actions.selectSingle(keep);
    },
    toggleSelection: (path) => {
      if (get().selectedPaths.has(path)) {
        set({ selectedPaths: new Set(), anchorPath: path, focusedPath: path });
        return;
      }
      actions.selectSingle(path);
    },
    selectRange: (path) => actions.selectSingle(path),
    selectAll: () => {},
  };
}

function createMultipleSelectionActions(set: SetState, get: GetState): SelectionActions {
  const visible = createVisibleItemsSelector();
  return {
    setSelection: (paths, opts) => {
      const state = get();
      const next = new Set(paths);
      let anchorPath: string | null;
      if (opts && "anchorPath" in opts) {
        anchorPath = opts.anchorPath ?? null;
      } else if (next.size === 0) {
        anchorPath = null;
      } else if (state.anchorPath && next.has(state.anchorPath)) {
        anchorPath = state.anchorPath;
      } else {
        anchorPath = next.values().next().value ?? null;
      }
      const focusedPath =
        opts && "focusedPath" in opts ? (opts.focusedPath ?? null) : state.focusedPath;
      set({ selectedPaths: next, anchorPath, focusedPath });
    },

    selectSingle: (path) => {
      set({
        selectedPaths: new Set([path]),
        anchorPath: path,
        focusedPath: path,
      });
    },

    toggleSelection: (path) => {
      set((state) => {
        const next = new Set(state.selectedPaths);
        if (next.has(path)) {
          next.delete(path);
        } else {
          next.add(path);
        }
        return {
          selectedPaths: next,
          anchorPath: path,
          focusedPath: path,
        };
      });
    },

    selectRange: (path, opts) => {
      const state = get();
      const paths = visible(state).map((i) => i.path);
      const targetIndex = paths.indexOf(path);
      if (targetIndex === -1) {
        const next = opts?.additive ? new Set([...state.selectedPaths, path]) : new Set([path]);
        set({
          selectedPaths: next,
          anchorPath: state.anchorPath ?? path,
          focusedPath: path,
        });
        return;
      }

      let anchorIndex = state.anchorPath !== null ? paths.indexOf(state.anchorPath) : -1;
      if (anchorIndex === -1 && state.focusedPath !== null) {
        anchorIndex = paths.indexOf(state.focusedPath);
      }
      if (anchorIndex === -1) {
        anchorIndex = targetIndex;
      }

      const start = Math.min(anchorIndex, targetIndex);
      const end = Math.max(anchorIndex, targetIndex);
      const range = paths.slice(start, end + 1);
      const next = opts?.additive ? new Set([...state.selectedPaths, ...range]) : new Set(range);

      set({
        selectedPaths: next,
        anchorPath: paths[anchorIndex] ?? path,
        focusedPath: path,
      });
    },

    setFocusedPath: (path) => {
      set({ focusedPath: path });
    },

    clearSelection: (opts) => {
      set((state) => ({
        selectedPaths: new Set(),
        anchorPath: null,
        focusedPath: opts?.preserveFocus ? state.focusedPath : null,
      }));
    },

    selectAll: () => {
      const state = get();
      const paths = visible(state).map((i) => i.path);
      const next = new Set(paths);
      const anchorPath =
        state.anchorPath && next.has(state.anchorPath) ? state.anchorPath : (paths[0] ?? null);
      const focusedPath =
        state.focusedPath && next.has(state.focusedPath) ? state.focusedPath : (paths[0] ?? null);
      set({
        selectedPaths: next,
        anchorPath,
        focusedPath,
      });
    },
  };
}
