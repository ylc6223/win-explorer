import type { FinderErrorContext } from "@win-explorer/core";
import { type ReactNode, createContext, useCallback, useContext, useRef } from "react";
import { useExplorerNotify } from "../context/ExplorerToastContext";
import { type ExplorerErrorOperation, asFinderError, describeError } from "./messages";

/** 错误来源信息，兼容 core 上报的 FinderErrorContext */
export interface ExplorerErrorInfo extends Omit<FinderErrorContext, "operation"> {
  operation: ExplorerErrorOperation;
}

export type ReportError = (error: unknown, info: ExplorerErrorInfo) => void;

const ExplorerErrorContext = createContext<ReportError | null>(null);

/**
 * 当前实例统一的错误出口。
 * 同一个 `FinderError` 实例只提示一次，避免 store 和命令层重复弹轻提示。
 */
export function ExplorerErrorProvider({ children }: { children: ReactNode }) {
  const notify = useExplorerNotify();
  const seenErrorsRef = useRef(new WeakSet<object>());

  const reportError = useCallback<ReportError>(
    (rawError, info) => {
      const error = asFinderError(rawError);
      if (error.code === "aborted") return;
      if (seenErrorsRef.current.has(error)) return;
      seenErrorsRef.current.add(error);
      notify("error", describeError(error, info.operation));
    },
    [notify]
  );

  return (
    <ExplorerErrorContext.Provider value={reportError}>{children}</ExplorerErrorContext.Provider>
  );
}

/** 获取当前实例统一的错误上报方法 */
export function useReportError(): ReportError {
  const report = useContext(ExplorerErrorContext);
  if (!report) {
    throw new Error("useReportError 必须在 <ExplorerErrorProvider> 内使用");
  }
  return report;
}
