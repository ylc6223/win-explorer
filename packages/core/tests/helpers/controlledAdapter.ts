import { FinderError } from "../../src/core/errors.js";
import type { FileItem, FileSystemAdapter, ListResult } from "../../src/core/types.js";

/** 被可控适配器捕获的单次调用记录 */
export interface ControlledCall {
  /** 调用的适配器方法名 */
  method: string;
  /** 传入的实参列表 */
  args: unknown[];
  /** 请求携带的取消信号（若有） */
  signal: AbortSignal | undefined;
  /** 手动以成功值结束该次调用 */
  resolve: (value: unknown) => void;
  /** 手动以错误拒绝该次调用 */
  reject: (error: Error) => void;
}

/** 可控测试适配器句柄 */
export interface ControlledAdapter {
  /** 供 Store 使用的适配器实例 */
  adapter: FileSystemAdapter;
  /** 历史上被调用过的所有记录 */
  calls: ControlledCall[];
  /** 获取尚未结束（未 resolve/reject）的调用列表 */
  pending(method?: string): ControlledCall[];
  /** 以成功值结束指定方法最早的一条在途调用 */
  resolveNext(method: string, value?: unknown): ControlledCall;
  /** 以错误拒绝指定方法最早的一条在途调用 */
  rejectNext(method: string, error: Error): ControlledCall;
  /** 向所有 `watch` 订阅者广播一条目录变更事件 */
  emitChange(path: string): void;
}

const METHODS = [
  "list",
  "stat",
  "createDirectory",
  "createFile",
  "delete",
  "move",
  "copy",
  "readFile",
  "writeFile",
  "search",
] as const;

/**
 * 创建一个可控测试适配器：每次方法调用都返回由测试代码手动决议的 Promise，
 * 便于模拟乱序响应、并发竞态与 `AbortSignal` 取消行为。
 */
export function createControlledAdapter(
  options: { methods?: readonly string[]; watch?: boolean } = {}
): ControlledAdapter {
  const calls: ControlledCall[] = [];
  const settled = new WeakSet<ControlledCall>();
  const watchers = new Set<(e: { type: "changed"; path: string }) => void>();
  const enabled = new Set(options.methods ?? METHODS);

  const adapter: Record<string, unknown> = {};
  for (const method of METHODS) {
    if (!enabled.has(method)) continue;
    adapter[method] = (...args: unknown[]) =>
      new Promise((resolve, reject) => {
        const last = args.at(-1);
        const signal =
          typeof last === "object" && last !== null && "signal" in last
            ? (last as { signal?: AbortSignal }).signal
            : undefined;
        const call: ControlledCall = {
          method,
          args,
          signal,
          resolve: (value) => {
            settled.add(call);
            resolve(value);
          },
          reject: (error) => {
            settled.add(call);
            reject(error);
          },
        };
        if (signal?.aborted) {
          call.reject(new FinderError("aborted", "aborted"));
          return;
        }
        signal?.addEventListener("abort", () => {
          call.reject(new FinderError("aborted", "aborted"));
        });
        calls.push(call);
      });
  }
  if (options.watch !== false) {
    adapter.watch = (cb: (e: { type: "changed"; path: string }) => void) => {
      watchers.add(cb);
      return () => watchers.delete(cb);
    };
  }

  const pending = (method?: string) =>
    calls.filter((c) => !settled.has(c) && (!method || c.method === method));

  return {
    adapter: adapter as unknown as FileSystemAdapter,
    calls,
    pending,
    resolveNext: (method, value) => {
      const call = pending(method)[0];
      if (!call) throw new Error(`No pending ${method} call`);
      call.resolve(value);
      return call;
    },
    rejectNext: (method, error) => {
      const call = pending(method)[0];
      if (!call) throw new Error(`No pending ${method} call`);
      call.reject(error);
      return call;
    },
    emitChange: (path) => {
      for (const cb of watchers) cb({ type: "changed", path });
    },
  };
}

/** 构造测试用文件条目 */
export const file = (path: string, extra: Partial<FileItem> = {}): FileItem => ({
  path,
  name: path.slice(path.lastIndexOf("/") + 1),
  kind: "file",
  ...extra,
});

/** 构造测试用目录条目 */
export const dir = (path: string, extra: Partial<FileItem> = {}): FileItem => ({
  path,
  name: path.slice(path.lastIndexOf("/") + 1),
  kind: "directory",
  ...extra,
});

/** 构造测试用目录列表返回结果 */
export const listing = (...items: FileItem[]): ListResult => ({ items });

/** 等待当前待处理的微任务队列执行完毕 */
export const flush = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
