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

  // biome-ignore lint/correctness/useExhaustiveDependencies: mutationSeq 递增表示文件发生写操作，需要重新拉取磁盘容量
  useEffect(() => {
    if (!drivesApi) {
      setDrives([]);
      return;
    }
    let cancelled = false;

    async function loadDrives() {
      try {
        const list = await drivesApi?.list();
        if (!cancelled && list) setDrives(list);
      } catch (error) {
        if (cancelled) return;
        setDrives([]);
        reportError(error, {
          operation: "drivesList",
          locationId: storeApi.getState().currentLocationId,
          paths: [],
        });
      }
    }

    loadDrives();
    return () => {
      cancelled = true;
    };
  }, [drivesApi, mutationSeq, reportError, storeApi]);

  return {
    hasDrives: Boolean(drivesApi),
    drives,
  };
}
