import { type FinderStoreApi, basename, normalizeName } from "@win-explorer/core";
import { useCallback } from "react";
import { asFinderError, describeErrorReason } from "../errors/messages";

export interface RenameCommitResult {
  ok: boolean;
  error?: string;
}

/**
 * 管理列表中的行内重命名提交与取消流程。
 */
export function useInlineRename(storeApi: FinderStoreApi) {
  const commitRename = useCallback(
    async (path: string, rawName: string): Promise<RenameCommitResult> => {
      if (normalizeName(rawName, { rules: "windows" }) === basename(path)) {
        storeApi.getState().stopEditing();
        return { ok: true };
      }
      try {
        const renamed = await storeApi.getState().rename(path, rawName);
        storeApi.getState().stopEditing();
        storeApi.getState().selectSingle(renamed.path);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: describeErrorReason(asFinderError(error), "rename") };
      }
    },
    [storeApi]
  );

  const cancelRename = useCallback(() => {
    storeApi.getState().stopEditing();
  }, [storeApi]);

  return { commitRename, cancelRename };
}
