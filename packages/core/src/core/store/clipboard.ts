import { FinderError } from "../errors.js";
import { normalizePath } from "../path.js";
import type { GetState, OperationResult, SetState } from "./context.js";
import type { OperationActions, TransferOptions } from "./operations.js";

/** 内部剪贴板相关动作接口 */
export interface ClipboardActions {
  /** 将指定路径以“复制”模式写入剪贴板 */
  copyToClipboard(paths: string[]): void;
  /** 将指定路径以“剪切”模式写入剪贴板 */
  cutToClipboard(paths: string[]): void;
  /** 将剪贴板中的条目粘贴到目标目录（默认为当前目录） */
  paste(toDir?: string, opts?: TransferOptions): Promise<OperationResult>;
  /** 清空剪贴板 */
  clearClipboard(): void;
}

/** 创建剪贴板动作集合 */
export function createClipboardActions(
  set: SetState,
  get: GetState,
  ops: OperationActions
): ClipboardActions {
  const put = (mode: "copy" | "cut", paths: string[]) => {
    set((s) => ({
      clipboard: {
        mode,
        locationId: s.currentLocationId,
        paths: paths.map(normalizePath),
      },
    }));
  };
  return {
    copyToClipboard: (paths) => {
      put("copy", paths);
    },
    cutToClipboard: (paths) => {
      put("cut", paths);
    },
    clearClipboard: () => {
      set({ clipboard: null });
    },
    paste: async (toDir, opts) => {
      const state = get();
      const clipboard = state.clipboard;
      const dest = normalizePath(toDir ?? state.currentPath);
      if (!clipboard || clipboard.paths.length === 0) {
        return { ok: [], failed: [] };
      }
      if (clipboard.locationId !== state.currentLocationId) {
        throw new FinderError("unsupported", "Pasting between locations is not supported");
      }
      if (clipboard.mode === "copy") {
        return ops.copy(clipboard.paths, dest, opts);
      }
      const result = await ops.move(clipboard.paths, dest, opts);
      if (result.failed.length === 0) set({ clipboard: null });
      return result;
    },
  };
}
