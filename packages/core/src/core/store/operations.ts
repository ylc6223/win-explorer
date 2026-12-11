import { mapWithConcurrency } from "../concurrency.js";
import { FinderError, toFinderError } from "../errors.js";
import { uniqueName, validateName } from "../naming.js";
import { basename, dirname, joinPath, normalizePath } from "../path.js";
import type { CapabilityName, FileItem, RequestOptions } from "../types.js";
import type { CacheActions } from "./cache.js";
import { adapterFor, cacheFor } from "./context.js";
import type { GetState, OperationResult, SetState, StoreContext } from "./context.js";
import { createDraft, insertEntry, isCircular, moveSubtrees, removeSubtrees } from "./draft.js";
import type { Draft } from "./draft.js";
import type { FinderState, OperationType } from "./state.js";

/** 文件读写与变更操作动作接口 */
export interface OperationActions {
  /** 创建新文件（默认在当前目录自动生成不冲突的名称） */
  createFile(opts?: { parent?: string; name?: string; content?: Blob | string }): Promise<FileItem>;
  /** 创建新文件夹（默认在当前目录自动生成不冲突的名称） */
  createDirectory(opts?: { parent?: string; name?: string }): Promise<FileItem>;
  /** 重命名单个文件或文件夹 */
  rename(path: string, newName: string): Promise<FileItem>;
  /** 批量移动条目到目标目录 */
  move(paths: string[], toDir: string): Promise<OperationResult>;
  /** 批量复制条目到目标目录（重名自动追加序号） */
  copy(paths: string[], toDir: string): Promise<OperationResult>;
  /** 批量删除条目 */
  deleteItems(paths: string[]): Promise<OperationResult>;
  /** 写入文件内容（创建或覆盖） */
  writeFile(path: string, data: Blob | string): Promise<FileItem>;
  /** 批量上传浏览器 File 对象到目标目录（默认当前目录） */
  upload(files: File[], toDir?: string): Promise<OperationResult>;
  /** 读取文件内容为 Blob */
  readFile(path: string, opts?: RequestOptions): Promise<Blob>;
  /** 清除最近一次记录的全局错误 */
  clearError(): void;
}

/** 单条成功完成的任务结果 */
interface Fulfilled<T> {
  target: string;
  value: T;
}

/** 通用文件操作执行管线描述 */
interface OperationSpec<T> {
  /** 操作类型 */
  type: OperationType;
  /** 执行该操作所需的适配器能力 */
  capability: CapabilityName;
  /** 目标路径列表 */
  targets: string[];
  /** 执行单条适配器调用；返回 `undefined` 表示跳过调用（视为成功且不修补缓存） */
  run: (target: string, signal: AbortSignal) => Promise<T | undefined> | undefined;
  /** 将所有成功结果一次性应用到缓存草稿 */
  apply: (fulfilled: Fulfilled<T>[], draft: Draft) => void;
  /** 返回内容受到影响、需要重新校验的目录路径列表 */
  affected: (fulfilled: Fulfilled<T>[]) => string[];
}

/** 获取缓存中指定目录下已有的子项名称列表 */
function namesIn(state: FinderState, dir: string): string[] {
  return (cacheFor(state).directories[dir]?.paths ?? []).map(basename);
}

/** 将所有成功返回的新条目批量写入草稿 */
const insertAll = (fulfilled: Fulfilled<FileItem>[], draft: Draft) => {
  for (const { value } of fulfilled) insertEntry(draft, value);
};

/** 提取所有成功条目的父目录路径列表 */
const parentsOf = (fulfilled: Fulfilled<FileItem>[]) =>
  fulfilled.map(({ value }) => dirname(value.path));

/** 创建文件读写与变更操作动作集合 */
export function createOperationActions(
  set: SetState,
  get: GetState,
  ctx: StoreContext,
  cache: CacheActions
): OperationActions {
  async function runOperation<T>(spec: OperationSpec<T>): Promise<OperationResult> {
    const state = get();
    if (!state.capabilities[spec.capability]) {
      throw new FinderError("unsupported", `The current adapter does not support "${spec.type}"`);
    }
    const locationId = state.currentLocationId;
    const id = `op-${++ctx.opSeq}`;
    const controller = new AbortController();
    set((s) => ({
      pendingOperations: {
        ...s.pendingOperations,
        [id]: { type: spec.type, paths: spec.targets, startedAt: Date.now() },
      },
    }));

    const settled = await mapWithConcurrency(
      spec.targets,
      ctx.options.concurrency,
      async (target) => spec.run(target, controller.signal)
    );

    const result: OperationResult = { ok: [], failed: [] };
    const fulfilled: Fulfilled<T>[] = [];
    for (const [index, outcome] of settled.entries()) {
      const target = spec.targets[index] as string;
      if (outcome.status === "fulfilled") {
        result.ok.push(target);
        if (outcome.value !== undefined) {
          fulfilled.push({ target, value: outcome.value });
        }
      } else {
        result.failed.push({
          path: target,
          error: toFinderError(outcome.reason, target),
        });
      }
    }

    set((s) => {
      const draft = createDraft(
        cacheFor(s, locationId),
        s.selectedPaths,
        s.expandedPaths,
        s.editingPath,
        s.anchorPath,
        s.focusedPath
      );
      spec.apply(fulfilled, draft);
      const { [id]: _done, ...pendingOperations } = s.pendingOperations;
      return {
        cache: {
          ...s.cache,
          [locationId]: {
            entries: draft.entries,
            directories: draft.directories,
          },
        },
        selectedPaths: draft.selectedPaths,
        anchorPath: draft.anchorPath,
        focusedPath: draft.focusedPath,
        expandedPaths: draft.expandedPaths,
        editingPath: draft.editingPath,
        pendingOperations,
        lastError: result.failed[0]?.error ?? s.lastError,
      };
    });

    const dirty = new Set([...spec.affected(fulfilled), ...ctx.deferredInvalidations]);
    ctx.deferredInvalidations.clear();
    if (get().currentLocationId === locationId) {
      if (Object.keys(get().pendingOperations).length === 0) {
        cache.invalidate([...dirty]);
      } else {
        for (const path of dirty) ctx.deferredInvalidations.add(path);
      }
    }

    const firstError = result.failed[0]?.error;
    if (firstError) ctx.options.onError?.(firstError);
    ctx.options.onOperation?.({
      type: spec.type,
      locationId,
      targets: spec.targets,
      result,
    });
    return result;
  }

  /** 执行单目标操作并返回生成的条目，失败时直接抛出错误 */
  async function single(spec: OperationSpec<FileItem>): Promise<FileItem> {
    let produced: FileItem | undefined;
    const result = await runOperation<FileItem>({
      ...spec,
      apply: (fulfilled, draft) => {
        produced = fulfilled[0]?.value;
        spec.apply(fulfilled, draft);
      },
    });
    const failure = result.failed[0];
    if (failure) throw failure.error;
    if (!produced) {
      throw new FinderError("unknown", "Operation produced no result");
    }
    return produced;
  }

  const create = (
    type: "createFile" | "createDirectory",
    parent: string | undefined,
    name: string | undefined,
    defaultName: string,
    run: (path: string, signal: AbortSignal) => Promise<FileItem> | undefined
  ): Promise<FileItem> => {
    const dir = normalizePath(parent ?? get().currentPath);
    const finalName = name ?? uniqueName(defaultName, namesIn(get(), dir));
    const invalid = validateName(finalName);
    if (invalid) return Promise.reject(new FinderError("unknown", invalid));
    return single({
      type,
      capability: type,
      targets: [joinPath(dir, finalName)],
      run,
      apply: insertAll,
      affected: () => [dir],
    });
  };

  return {
    createFile: ({ parent, name, content } = {}) =>
      create("createFile", parent, name, "untitled.txt", (path, signal) =>
        adapterFor(get()).createFile?.(path, { content, signal })
      ),

    createDirectory: ({ parent, name } = {}) =>
      create("createDirectory", parent, name, "untitled folder", (path, signal) =>
        adapterFor(get()).createDirectory?.(path, { signal })
      ),

    rename: (path, newName) => {
      const source = normalizePath(path);
      const invalid = validateName(newName);
      if (invalid) return Promise.reject(new FinderError("unknown", invalid));
      const existing = cacheFor(get()).entries[source];
      if (basename(source) === newName && existing) {
        return Promise.resolve(existing);
      }
      const target = joinPath(dirname(source), newName);
      return single({
        type: "rename",
        capability: "move",
        targets: [source],
        run: (from, signal) => adapterFor(get()).move?.(from, target, { signal }),
        apply: (fulfilled, draft) => {
          moveSubtrees(draft, new Map(fulfilled.map((f) => [f.target, f.value])));
        },
        affected: () => [dirname(source)],
      });
    },

    move: (paths, toDir) => {
      const dest = normalizePath(toDir);
      return runOperation<FileItem>({
        type: "move",
        capability: "move",
        targets: paths.map(normalizePath),
        run: (from, signal): Promise<FileItem | undefined> | undefined => {
          // 已经在目标目录中，无需调用适配器
          if (dirname(from) === dest) return undefined;
          if (isCircular(from, dest)) {
            return Promise.reject(
              new FinderError("unknown", `Cannot move ${from} into itself`, {
                path: from,
              })
            );
          }
          return adapterFor(get()).move?.(from, joinPath(dest, basename(from)), {
            signal,
          });
        },
        apply: (fulfilled, draft) => {
          moveSubtrees(draft, new Map(fulfilled.map((f) => [f.target, f.value])));
        },
        affected: (fulfilled) => [
          ...fulfilled.map((f) => dirname(f.target)),
          ...(fulfilled.length > 0 ? [dest] : []),
        ],
      });
    },

    copy: (paths, toDir) => {
      const dest = normalizePath(toDir);
      const taken = new Set(namesIn(get(), dest));
      return runOperation<FileItem>({
        type: "copy",
        capability: "copy",
        targets: paths.map(normalizePath),
        run: (from, signal) => {
          if (isCircular(from, dest)) {
            return Promise.reject(
              new FinderError("unknown", `Cannot copy ${from} into itself`, {
                path: from,
              })
            );
          }
          const name = uniqueName(basename(from), taken);
          taken.add(name);
          return adapterFor(get()).copy?.(from, joinPath(dest, name), {
            signal,
          });
        },
        apply: insertAll,
        affected: (fulfilled) => (fulfilled.length > 0 ? [dest] : []),
      });
    },

    deleteItems: (paths) =>
      runOperation<true>({
        type: "delete",
        capability: "delete",
        targets: paths.map(normalizePath),
        run: async (target, signal) => {
          await adapterFor(get()).delete?.(target, { signal });
          return true as const;
        },
        apply: (fulfilled, draft) => {
          removeSubtrees(
            draft,
            fulfilled.map((f) => f.target)
          );
        },
        affected: (fulfilled) => fulfilled.map((f) => dirname(f.target)),
      }),

    writeFile: (path, data) => {
      const target = normalizePath(path);
      return single({
        type: "writeFile",
        capability: "writeFile",
        targets: [target],
        run: (t, signal) => adapterFor(get()).writeFile?.(t, data, { signal }),
        apply: insertAll,
        affected: () => [dirname(target)],
      });
    },

    upload: (files, toDir) => {
      const dest = normalizePath(toDir ?? get().currentPath);
      const taken = new Set(namesIn(get(), dest));
      const byPath = new Map<string, File>();
      for (const file of files) {
        const name = uniqueName(file.name || "untitled", taken);
        taken.add(name);
        byPath.set(joinPath(dest, name), file);
      }
      return runOperation<FileItem>({
        type: "upload",
        capability: "writeFile",
        targets: [...byPath.keys()],
        run: (target, signal) =>
          adapterFor(get()).writeFile?.(target, byPath.get(target) as File, {
            signal,
          }),
        apply: insertAll,
        affected: parentsOf,
      });
    },

    readFile: (path, opts) => {
      const adapter = adapterFor(get());
      if (!adapter.readFile) {
        return Promise.reject(
          new FinderError("unsupported", "The current adapter cannot read files")
        );
      }
      return adapter.readFile(normalizePath(path), opts);
    },

    clearError: () => {
      set({ lastError: null });
    },
  };
}
