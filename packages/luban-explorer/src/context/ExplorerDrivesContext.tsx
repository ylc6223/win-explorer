import { type ReactNode, createContext, useContext, useEffect, useMemo, useState } from "react";
import { useExplorerError } from "../errors/ExplorerErrorContext";
import type { LubanDriveInfo, LubanExplorerAdapter } from "../types";
import { useFinderMutationSeq, useFinderStoreApi } from "./FinderStoreContext";

export interface ExplorerDrivesContextValue {
  hasDrives: boolean;
  drives: LubanDriveInfo[];
}

const ExplorerDrivesContext = createContext<ExplorerDrivesContextValue | null>(null);

export interface ExplorerDrivesProviderProps {
  drivesApi?: LubanExplorerAdapter["drives"];
  children: ReactNode;
}

/**
 * 独立管理左侧“磁盘空间”可选扩展数据。
 * 仅在宿主传入 `lubanAdapter.drives` 时加载，并在通用文件变更信号递增时按需重新拉取。
 */
export function ExplorerDrivesProvider({ drivesApi, children }: ExplorerDrivesProviderProps) {
  const storeApi = useFinderStoreApi();
  const reportError = useExplorerError();
  const mutationSeq = useFinderMutationSeq();
  const [drives, setDrives] = useState<LubanDriveInfo[]>([]);

  useEffect(() => {
    if (!drivesApi) {
      setDrives([]);
      return;
    }
    // 监听通用文件变更信号：仅当接入磁盘扩展时按需重新拉取容量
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

  const value = useMemo<ExplorerDrivesContextValue>(
    () => ({
      hasDrives: Boolean(drivesApi),
      drives,
    }),
    [drives, drivesApi]
  );

  return <ExplorerDrivesContext.Provider value={value}>{children}</ExplorerDrivesContext.Provider>;
}

/** 订阅左侧磁盘空间列表（与视图、标签状态隔离） */
export function useLubanDrives(): ExplorerDrivesContextValue {
  const ctx = useContext(ExplorerDrivesContext);
  if (!ctx) {
    throw new Error("useLubanDrives 必须在 <FinderProvider> 内使用");
  }
  return ctx;
}
