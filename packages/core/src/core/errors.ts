import type { NameErrorCode } from "./naming.js";

/**
 * 文件系统统一错误码。界面按错误码生成给用户看的文案，`message` 只用于调试。
 * - `invalid_name`：名称不合法（具体原因见 `FinderError.nameError`）
 * - `cross_location`：在不同挂载位置之间粘贴
 * - `conflict`：同一批移动或复制中有多个条目要放到同一个名称下
 * - `invalid_target`：把文件夹移进或复制进它自己（或用它的子项替换它）
 * - `quota_exceeded`：存储空间已满
 */
export type FinderErrorCode =
  | "not_found"
  | "exists"
  | "permission"
  | "unsupported"
  | "aborted"
  | "invalid_name"
  | "cross_location"
  | "conflict"
  | "invalid_target"
  | "quota_exceeded"
  | "unknown";

/** 文件管理器标准错误类，附带错误码与关联路径 */
export class FinderError extends Error {
  /** 结构化错误码 */
  readonly code: FinderErrorCode;
  /** 触发错误的路径（可选） */
  readonly path: string | undefined;
  /** `code` 为 `invalid_name` 时，名称不合法的具体原因 */
  readonly nameError: NameErrorCode | undefined;

  constructor(
    code: FinderErrorCode,
    message: string,
    options: { path?: string; cause?: unknown; nameError?: NameErrorCode } = {}
  ) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = "FinderError";
    this.code = code;
    this.path = options.path;
    this.nameError = options.nameError;
  }

  /** 判断某个错误是否为 `FinderError`，可选进一步校验指定错误码 */
  static is(error: unknown, code?: FinderErrorCode): error is FinderError {
    return error instanceof FinderError && (code === undefined || error.code === code);
  }
}

/** 常见 DOMException 及云存储（如 AWS SDK / S3）错误名到 `FinderErrorCode` 的映射表 */
const DOM_EXCEPTION_CODES: Record<string, FinderErrorCode> = {
  AbortError: "aborted",
  NotFoundError: "not_found",
  NotAllowedError: "permission",
  SecurityError: "permission",
  TypeMismatchError: "not_found",
  InvalidModificationError: "exists",
  NoModificationAllowedError: "permission",
  QuotaExceededError: "quota_exceeded",
  // Firefox 写满 Storage 时的异常名
  NS_ERROR_DOM_QUOTA_REACHED: "quota_exceeded",
  // AWS SDK / S3 常见错误名
  NotFound: "not_found",
  NoSuchKey: "not_found",
  NoSuchBucket: "not_found",
  AccessDenied: "permission",
  Forbidden: "permission",
};

/** 将任意抛出的异常标准化为 `FinderError` */
export function toFinderError(error: unknown, path?: string): FinderError {
  if (error instanceof FinderError) {
    return error;
  }
  if (isErrorLike(error)) {
    const code = DOM_EXCEPTION_CODES[error.name] ?? "unknown";
    return new FinderError(code, error.message, { path, cause: error });
  }
  return new FinderError("unknown", String(error), { path, cause: error });
}

/** 若取消信号已触发，立即抛出 `aborted` 类型的 `FinderError` */
export function throwIfAborted(signal?: AbortSignal, path?: string): void {
  if (signal?.aborted) {
    throw new FinderError("aborted", "Operation aborted", { path });
  }
}

/** 跨 realm 环境（如 jsdom 中的 DOMException）下 `instanceof Error` 可能失效，故采用鸭子类型判断 */
function isErrorLike(value: unknown): value is { name: string; message: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { name?: unknown }).name === "string" &&
    typeof (value as { message?: unknown }).message === "string"
  );
}
