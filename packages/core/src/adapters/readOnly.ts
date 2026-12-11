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
  const { stat, readFile, getDownloadUrl, search, watch, dispose } = adapter;
  if (stat) view.stat = (path, opts) => stat.call(adapter, path, opts);
  if (readFile) view.readFile = (path, opts) => readFile.call(adapter, path, opts);
  if (getDownloadUrl) {
    view.getDownloadUrl = (path, opts) => getDownloadUrl.call(adapter, path, opts);
  }
  if (search) view.search = (query, opts) => search.call(adapter, query, opts);
  if (watch) view.watch = (cb) => watch.call(adapter, cb);
  if (dispose) view.dispose = () => dispose.call(adapter);
  return view;
}

/** 原地移除适配器实例上的所有写操作方法（供适配器构造函数在只读模式下调用） */
export function stripMutations(adapter: object): void {
  const self = adapter as Record<string, unknown>;
  for (const method of MUTATING) self[method] = undefined;
}
