import { useEffect, useState } from "react";
import { useExplorerAdapter, useFinderMutationSeq, useFinderStoreApi } from "../../context";
import { useExplorerError } from "../../errors/ExplorerErrorContext";
import type { LubanDriveInfo } from "../../types";

export interface ExplorerDrivesResult {
  hasDrives: boolean;
  drives: LubanDriveInfo[];
}

/**
 * 读取左侧边栏的磁盘空间列表。
 * 仅在侧边栏挂载且接入 `adapter.drives` 时请求，并在文件变更后自动刷新容量。
 */
export function useExplorerDrives(): ExplorerDrivesResult {
  const storeApi = useFinderStoreApi();
  const { drives: drivesApi } = useExplorerAdapter();
  const reportError = useExplorerError();
  const mutationSeq = useFinderMutationSeq();
  const [drives, setDrives] = useState<LubanDriveInfo[]>([]);

  useEffect(() => {
    if (!drivesApi) {
      setDrives([]);
      return;
    }
    void mutationSeq;
    let cancelled = false;
    void drivesApi
      .list()
      .then((list) => {
        if (!cancelled) setDrives(list);
      })
      .catch((error) => {
        if (cancelled) return;
        setDrives([]);
        reportError(error, {
          operation: "drivesList",
          locationId: storeApi.getState().currentLocationId,
          paths: [],
        });
      });
    return () => {
      cancelled = true;
    };
  }, [drivesApi, mutationSeq, reportError, storeApi]);

  return {
    hasDrives: Boolean(drivesApi),
    drives,
  };
}
