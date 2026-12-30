import {
  type FileItem,
  type FinderStoreApi,
  basename,
  normalizeName,
  normalizePath,
} from "@win-explorer/core";
import { useCallback } from "react";
import { asFinderError, describeErrorReason } from "../errors/messages";

export type DialogFolderActionResult = { ok: true; item: FileItem } | { ok: false; error: string };

/**
 * 提供目标目录选择弹窗专用的就地新建、重命名与删除文件夹动作。
 */
export function useDialogFolderActions(storeApi: FinderStoreApi) {
  const createFolderInDirectory = useCallback(
    async (parentPath: string, rawName: string): Promise<DialogFolderActionResult> => {
      try {
        const created = await storeApi
          .getState()
          .createDirectory({ parent: normalizePath(parentPath), name: rawName });
        return { ok: true, item: created };
      } catch (error) {
        return {
          ok: false,
          error: describeErrorReason(asFinderError(error), "createDirectory"),
        };
      }
    },
    [storeApi]
  );

  const renameFolderInDirectory = useCallback(
    async (path: string, rawName: string): Promise<DialogFolderActionResult> => {
      const normalized = normalizePath(path);
      if (normalizeName(rawName, { rules: "windows" }) === basename(normalized)) {
        const state = storeApi.getState();
        const existing = state.cache[state.currentLocationId]?.entries[normalized];
        return {
          ok: true,
          item: existing ?? { path: normalized, name: basename(normalized), kind: "directory" },
        };
      }
      try {
        const renamed = await storeApi.getState().rename(normalized, rawName);
        return { ok: true, item: renamed };
      } catch (error) {
        return {
          ok: false,
          error: describeErrorReason(asFinderError(error), "rename"),
        };
      }
    },
    [storeApi]
  );

  const deleteFolderInDirectory = useCallback(
    async (path: string): Promise<boolean> => {
      const normalized = normalizePath(path);
      const result = await storeApi.getState().deleteItems([normalized]);
      return result.ok.length > 0;
    },
    [storeApi]
  );

  return {
    createFolderInDirectory,
    renameFolderInDirectory,
    deleteFolderInDirectory,
  };
}
