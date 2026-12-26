import type { FinderError } from "@win-explorer/core";
import { type ReactNode, createContext, useCallback, useContext, useRef } from "react";
import { useExplorerNotify } from "../context/ExplorerToastContext";
import { type ExplorerErrorOperation, asFinderError, describeError } from "./messages";

/** 交给宿主 `onError` 的错误上下文 */
export interface ExplorerErrorInfo {
  /** 出错的操作 */
  operation: ExplorerErrorOperation;
  /** 发生错误的挂载位置 ID；渲染出错等与位置无关的错误为 `null` */
  locationId: string | null;
  /** 出错的路径（批量操作时为全部失败的路径） */
  paths: readonly string[];
  /** 内置提示会显示的中文文案，宿主自己展示时可以直接使用 */
  message: string;
}

/**
 * 宿主的错误回调。返回 `false` 时不显示内置提示，由宿主自己处理；
 * 其他返回值照常显示内置提示。
 */
export type FileExplorerErrorHandler = (error: FinderError, info: ExplorerErrorInfo) => unknown;

export type ReportErrorContext = Omit<ExplorerErrorInfo, "message">;

export type ReportError = (error: unknown, context: ReportErrorContext) => void;

/**
 * 这些操作的错误已经显示在界面上，不再额外弹提示：
 * 目录加载失败显示在内容区（带“重试”），重命名失败显示在改名输入框下方。
 */
const INLINE_OPERATIONS: ReadonlySet<ExplorerErrorOperation> = new Set([
  "list",
  "rename",
  "render",
]);

const ReportErrorContextValue = createContext<ReportError | null>(null);

export interface ExplorerErrorProviderProps {
  onError?: FileExplorerErrorHandler;
  children: ReactNode;
}

/**
 * 界面层唯一的错误出口。store 的 `onError`、操作抛出的异常、搜索失败都汇总到 `reportError`：
 * 先交给宿主 `onError`，宿主没有拦下时再弹出内置提示。
 * 同一个错误对象只处理一次——core 先通过 `onError` 报告、随后又把同一个错误抛给调用方时不会重复提示。
 */
export function ExplorerErrorProvider({ onError, children }: ExplorerErrorProviderProps) {
  const notify = useExplorerNotify();
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const reportedRef = useRef(new WeakSet<FinderError>());

  const reportError = useCallback<ReportError>(
    (raw, context) => {
      const error = asFinderError(raw);
      if (error.code === "aborted" || reportedRef.current.has(error)) return;
      reportedRef.current.add(error);

      const message = describeError(error, context.operation);
      const handled = onErrorRef.current?.(error, { ...context, message }) === false;
      if (handled || INLINE_OPERATIONS.has(context.operation)) return;
      const count = context.paths.length;
      notify("error", count > 1 ? message.replace("：", `（${count} 个项目）：`) : message);
    },
    [notify]
  );

  return (
    <ReportErrorContextValue.Provider value={reportError}>
      {children}
    </ReportErrorContextValue.Provider>
  );
}

/** 获取当前实例的错误出口 */
export function useReportError(): ReportError {
  const reportError = useContext(ReportErrorContextValue);
  if (!reportError) {
    throw new Error("useReportError 必须在 <ExplorerErrorProvider> 内部使用");
  }
  return reportError;
}
