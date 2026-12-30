import type { FinderError } from "@win-explorer/core";
import { type ReactNode, createContext, useCallback, useContext, useRef } from "react";
import { useExplorerNotify } from "../context/ExplorerToastContext";
import { type ExplorerErrorOperation, asFinderError, describeError } from "./messages";

/** 交给宿主 `onError` 的错误上下文 */
export interface LubanErrorInfo {
  /** 出错的操作 */
  operation: ExplorerErrorOperation;
  /** 发生错误的挂载位置 ID；与位置无关的错误为 `null` */
  locationId: string | null;
  /** 出错的路径（批量操作时为全部失败的路径） */
  paths: readonly string[];
  /** 内置提示会显示的中文文案，宿主自行展示时可以直接使用 */
  message: string;
}

/**
 * 宿主的错误回调。
 * 返回 `false` 时不显示内置轻提示，由宿主自行处理；其他返回值照常按默认规则提示。
 */
export type LubanFileExplorerErrorHandler = (error: FinderError, info: LubanErrorInfo) => unknown;

/** 错误来源信息，兼容 core 上报的 FinderErrorContext */
export type ExplorerErrorInfo = Omit<LubanErrorInfo, "message">;

export type ReportError = (error: unknown, info: ExplorerErrorInfo) => void;

export interface ExplorerErrorProviderProps {
  onError?: LubanFileExplorerErrorHandler;
  children: ReactNode;
}

/**
 * 这些操作的错误已在界面原位展示（目录加载和标签筛选显示重试区，改名失败显示在输入框下方），
 * 不再额外弹出轻提示，避免同一个错误提示两次。
 */
const INLINE_ERROR_OPERATIONS: ReadonlySet<ExplorerErrorOperation> = new Set([
  "list",
  "rename",
  "tagFilter",
  "render",
]);

const ExplorerErrorContext = createContext<ReportError | null>(null);

/** 批量操作失败时，在中文冒号前补充失败项目数量 */
function formatToastMessage(message: string, pathCount: number): string {
  if (pathCount <= 1) return message;
  return message.replace("：", `（${pathCount} 个项目）：`);
}

/**
 * 当前实例统一的错误出口。
 * 先交给宿主 `onError`（若返回 `false` 则拦截内置提示）；
 * 同一错误实例只处理一次，避免 store 和命令层重复提示。
 */
export function ExplorerErrorProvider({ onError, children }: ExplorerErrorProviderProps) {
  const notify = useExplorerNotify();
  const seenErrorsRef = useRef(new WeakSet<object>());
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const reportError = useCallback<ReportError>(
    (rawError, info) => {
      const error = asFinderError(rawError);

      // 1. 忽略主动中止的错误，并对同一错误实例去重
      if (error.code === "aborted") return;
      if (seenErrorsRef.current.has(error)) return;
      seenErrorsRef.current.add(error);

      // 2. 优先通知宿主，若宿主返回 false 则拦截内置提示
      const message = describeError(error, info.operation);
      const isInterceptedByHost = onErrorRef.current?.(error, { ...info, message }) === false;
      if (isInterceptedByHost) return;

      // 3. 已在界面原位展示的操作不再弹出轻提示
      if (INLINE_ERROR_OPERATIONS.has(info.operation)) return;

      // 4. 展示内置错误轻提示
      const toastMessage = formatToastMessage(message, info.paths.length);
      notify("error", toastMessage);
    },
    [notify]
  );

  return (
    <ExplorerErrorContext.Provider value={reportError}>{children}</ExplorerErrorContext.Provider>
  );
}

/** 获取当前实例统一的错误上报方法 */
export function useExplorerError(): ReportError {
  const reportError = useContext(ExplorerErrorContext);
  if (!reportError) {
    throw new Error("useExplorerError 必须在 <ExplorerErrorProvider> 内使用");
  }
  return reportError;
}
