import type { FileSystemAdapter } from "../core/types.js";

/** 需要被剥离的写操作方法名列表 */
const MUTATING = ["createDirectory", "createFile", "delete", "move", "copy", "writeFile"] as const;

/**
 * 返回 `adapter` 的只读包装视图（移除所有写操作方法），
 * 使 Store 自动将对应写入能力识别为不可用，同时不修改原始适配器实例。
 */
export function readOnlyAdapter(adapter: FileSystemAdapter): FileSystemAdapter {
  const view: FileSystemAdapter = {
    list: (path, opts) => adapter.list(path, opts),
  };
  if (adapter.stat) view.stat = (path, opts) => adapter.stat?.(path, opts) as never;
  if (adapter.readFile) view.readFile = (path, opts) => adapter.readFile?.(path, opts) as never;
  if (adapter.getDownloadUrl) {
    view.getDownloadUrl = (path, opts) => adapter.getDownloadUrl?.(path, opts) as never;
  }
  if (adapter.search) view.search = (query, opts) => adapter.search?.(query, opts) as never;
  if (adapter.watch) view.watch = (cb) => adapter.watch?.(cb) as never;
  if (adapter.dispose) view.dispose = () => adapter.dispose?.();
  return view;
}

/** 原地移除适配器实例上的所有写操作方法（供适配器构造函数在只读模式下调用） */
export function stripMutations(adapter: object): void {
  const self = adapter as Record<string, unknown>;
  for (const method of MUTATING) self[method] = undefined;
}
