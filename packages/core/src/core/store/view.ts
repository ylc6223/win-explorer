import { normalizePath } from "../path.js";
import type { SortDescriptor } from "../types.js";
import type { SetState } from "./context.js";

/** 视图显示选项相关动作接口 */
export interface ViewActions {
  /** 设置排序规则 */
  setSort(sort: SortDescriptor): void;
  /** 设置是否显示隐藏文件 */
  setShowHidden(showHidden: boolean): void;
  /** 设置是否始终将文件夹排在前面 */
  setFoldersFirst(foldersFirst: boolean): void;
}

/** 行内重命名编辑态相关动作接口 */
export interface EditingActions {
  /** 进入指定路径的重命名编辑态 */
  startEditing(path: string): void;
  /** 退出当前重命名编辑态 */
  stopEditing(): void;
}

/** 创建视图显示选项动作集合 */
export function createViewActions(set: SetState): ViewActions {
  return {
    setSort: (sort) => {
      set({ sort });
    },
    setShowHidden: (showHidden) => {
      set({ showHidden });
    },
    setFoldersFirst: (foldersFirst) => {
      set({ foldersFirst });
    },
  };
}

/** 创建行内重命名编辑态动作集合 */
export function createEditingActions(set: SetState): EditingActions {
  return {
    startEditing: (path) => {
      set({ editingPath: normalizePath(path) });
    },
    stopEditing: () => {
      set({ editingPath: null });
    },
  };
}
