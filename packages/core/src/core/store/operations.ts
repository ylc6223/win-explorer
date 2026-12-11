import { mapWithConcurrency } from "../concurrency.js";
import { FinderError, toFinderError } from "../errors.js";
import { uniqueName, validateName } from "../naming.js";
import { basename, dirname, joinPath, normalizePath } from "../path.js";
import type { CapabilityName, FileItem, FileSystemAdapter, RequestOptions } from "../types.js";
import type { CacheActions } from "./cache.js";
import {
  adapterFor,
  cacheFor,
  deferInvalidation,
  hasPendingOperationsFor,
  takeDeferredInvalidations,
} from "./context.js";
import type { GetState, OperationResult, SetState, StoreContext } from "./context.js";
import { createDraft, insertEntry, isCircular, moveSubtrees, removeSubtrees } from "./draft.js";
import type { Draft } from "./draft.js";
import type { FinderState, OperationType } from "./state.js";

/** 移动或复制遇到同名目标时的处理策略 */
export type ConflictResolution = "replace" | "skip" | "rename";

/** 移动或复制操作的冲突处理配置 */
export interface TransferOptions {
  /** 默认冲突处理策略（copy 未指定时为 "rename"；move 未指定时交由适配器直接处理） */
  conflictResolution?: ConflictResolution;
  /** 按源路径单独指定的冲突处理策略（优先级高于 conflictResolution） */
  conflicts?: Readonly<Record<string, ConflictResolution>>;
}

/** 文件读写与变更操作动作接口 */
export interface OperationActions {
  /** 创建新文件（默认在当前目录自动生成不冲突的名称） */
  createFile(opts?: { parent?: string; name?: string; content?: Blob | string }): Promise<FileItem>;
  /** 创建新文件夹（默认在当前目录自动生成不冲突的名称） */
  createDirectory(opts?: { parent?: string; name?: string }): Promise<FileItem>;
  /** 重命名单个文件或文件夹 */
  rename(path: string, newName: string): Promise<FileItem>;
  /** 批量移动条目到目标目录 */
  move(paths: string[], toDir: string, opts?: TransferOptions): Promise<OperationResult>;
  /** 批量复制条目到目标目录（默认重名自动追加序号，也支持通过 opts 指定替换或跳过） */
  copy(paths: string[], toDir: string, opts?: TransferOptions): Promise<OperationResult>;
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
  /** 执行单条适配器调用（使用操作启动时锁定的适配器）；返回 `undefined` 表示跳过调用 */
  run: (
    target: string,
    signal: AbortSignal,
    adapter: FileSystemAdapter
  ) => Promise<T | undefined> | undefined;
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
  async function executeOperation<T>(
    spec: OperationSpec<T>
  ): Promise<{ result: OperationResult; fulfilled: Fulfilled<T>[] }> {
    const state = get();
    if (!state.capabilities[spec.capability]) {
      throw new FinderError("unsupported", `The current adapter does not support "${spec.type}"`);
    }
    const locationId = state.currentLocationId;
    const adapter = adapterFor(state, locationId);
    const id = `op-${++ctx.opSeq}`;
    const controller = new AbortController();
    set((s) => ({
      pendingOperations: {
        ...s.pendingOperations,
        [id]: { type: spec.type, locationId, paths: spec.targets, startedAt: Date.now() },
      },
    }));

    const settled = await mapWithConcurrency(
      spec.targets,
      ctx.options.concurrency,
      async (target) => spec.run(target, controller.signal, adapter)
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
      const { [id]: _done, ...pendingOperations } = s.pendingOperations;
      const currentLoc = s.locations.find((l) => l.id === locationId);
      // 若操作在途期间该位置已被移除或更换了适配器，仅清理 pendingOperations，避免回写孤儿缓存
      if (currentLoc?.adapter !== adapter) {
        return {
          pendingOperations,
          lastError: result.failed[0]?.error ?? s.lastError,
        };
      }
      const isCurrentLocation = s.currentLocationId === locationId;
      const draft = createDraft(cacheFor(s, locationId), isCurrentLocation ? s : undefined);
      spec.apply(fulfilled, draft);
      const { entries, directories, ...view } = draft;
      return {
        cache: {
          ...s.cache,
          [locationId]: { entries, directories },
        },
        ...(isCurrentLocation ? view : {}),
        pendingOperations,
        lastError: result.failed[0]?.error ?? s.lastError,
      };
    });

    const latest = get();
    const latestLoc = latest.locations.find((l) => l.id === locationId);
    if (latestLoc?.adapter === adapter) {
      const deferred = takeDeferredInvalidations(ctx, locationId);
      const dirty = new Set([...spec.affected(fulfilled), ...deferred]);
      if (hasPendingOperationsFor(latest, locationId)) {
        deferInvalidation(ctx, locationId, dirty);
      } else if (dirty.size > 0) {
        cache.invalidate([...dirty], locationId);
      }
    } else {
      ctx.deferredInvalidations.delete(locationId);
    }

    const firstError = result.failed[0]?.error;
    if (firstError) ctx.options.onError?.(firstError);
    ctx.options.onOperation?.({
      type: spec.type,
      locationId,
      targets: spec.targets,
      result,
    });
    return { result, fulfilled };
  }

  async function runOperation<T>(spec: OperationSpec<T>): Promise<OperationResult> {
    const { result } = await executeOperation(spec);
    return result;
  }

  /** 执行单目标操作并返回生成的条目，失败时直接抛出错误 */
  async function single(spec: OperationSpec<FileItem>): Promise<FileItem> {
    const { result, fulfilled } = await executeOperation<FileItem>(spec);
    const failure = result.failed[0];
    if (failure) throw failure.error;
    const produced = fulfilled[0]?.value;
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
    run: (
      path: string,
      signal: AbortSignal,
      adapter: FileSystemAdapter
    ) => Promise<FileItem> | undefined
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
      create("createFile", parent, name, "untitled.txt", (path, signal, adapter) =>
        adapter.createFile?.(path, { content, signal })
      ),

    createDirectory: ({ parent, name } = {}) =>
      create("createDirectory", parent, name, "untitled folder", (path, signal, adapter) =>
        adapter.createDirectory?.(path, { signal })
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
        run: (from, signal, adapter) => adapter.move?.(from, target, { signal }),
        apply: (fulfilled, draft) => {
          moveSubtrees(draft, new Map(fulfilled.map((f) => [f.target, f.value])));
        },
        affected: () => [dirname(source)],
      });
    },

    move: (paths, toDir, opts) => {
      const dest = normalizePath(toDir);
      const taken = new Set(namesIn(get(), dest));
      const replacedTargets = new Set<string>();
      return runOperation<FileItem>({
        type: "move",
        capability: "move",
        targets: paths.map(normalizePath),
        run: async (from, signal, adapter): Promise<FileItem | undefined> => {
          // 已经在目标目录中，无需调用适配器
          if (dirname(from) === dest) return undefined;
          if (isCircular(from, dest)) {
            throw new FinderError("unknown", `Cannot move ${from} into itself`, {
              path: from,
            });
          }
          const base = basename(from);
          const defaultTarget = joinPath(dest, base);
          const resolution = opts?.conflicts?.[from] ?? opts?.conflictResolution;
          if (taken.has(base) && resolution) {
            if (resolution === "skip") return undefined;
            if (resolution === "rename") {
              const nextName = uniqueName(base, taken);
              taken.add(nextName);
              return adapter.move?.(from, joinPath(dest, nextName), { signal });
            }
            if (resolution === "replace") {
              if (!adapter.delete) {
                throw new FinderError(
                  "unsupported",
                  "The current adapter cannot replace existing items",
                  {
                    path: defaultTarget,
                  }
                );
              }
              await adapter.delete(defaultTarget, { signal });
              replacedTargets.add(defaultTarget);
              return adapter.move?.(from, defaultTarget, { signal });
            }
          }
          taken.add(base);
          return adapter.move?.(from, defaultTarget, { signal });
        },
        apply: (fulfilled, draft) => {
          if (replacedTargets.size > 0) {
            removeSubtrees(draft, replacedTargets);
          }
          moveSubtrees(draft, new Map(fulfilled.map((f) => [f.target, f.value])));
        },
        affected: (fulfilled) => [
          ...fulfilled.map((f) => dirname(f.target)),
          ...(fulfilled.length > 0 ? [dest] : []),
        ],
      });
    },

    copy: (paths, toDir, opts) => {
      const dest = normalizePath(toDir);
      const taken = new Set(namesIn(get(), dest));
      const replacedTargets = new Set<string>();
      return runOperation<FileItem>({
        type: "copy",
        capability: "copy",
        targets: paths.map(normalizePath),
        run: async (from, signal, adapter): Promise<FileItem | undefined> => {
          if (isCircular(from, dest)) {
            throw new FinderError("unknown", `Cannot copy ${from} into itself`, {
              path: from,
            });
          }
          const base = basename(from);
          const defaultTarget = joinPath(dest, base);
          // 同目录复制始终生成副本，避免覆盖或误删源文件自身
          const isSameDir = dirname(from) === dest;
          const resolution = isSameDir
            ? "rename"
            : (opts?.conflicts?.[from] ?? opts?.conflictResolution ?? "rename");

          if (taken.has(base)) {
            if (resolution === "skip") return undefined;
            if (resolution === "replace") {
              if (!adapter.delete) {
                throw new FinderError(
                  "unsupported",
                  "The current adapter cannot replace existing items",
                  {
                    path: defaultTarget,
                  }
                );
              }
              await adapter.delete(defaultTarget, { signal });
              replacedTargets.add(defaultTarget);
              return adapter.copy?.(from, defaultTarget, { signal });
            }
            const nextName = uniqueName(base, taken);
            taken.add(nextName);
            return adapter.copy?.(from, joinPath(dest, nextName), { signal });
          }

          taken.add(base);
          return adapter.copy?.(from, defaultTarget, { signal });
        },
        apply: (fulfilled, draft) => {
          if (replacedTargets.size > 0) {
            removeSubtrees(draft, replacedTargets);
          }
          insertAll(fulfilled, draft);
        },
        affected: (fulfilled) => (fulfilled.length > 0 ? [dest] : []),
      });
    },

    deleteItems: (paths) =>
      runOperation<true>({
        type: "delete",
        capability: "delete",
        targets: paths.map(normalizePath),
        run: async (target, signal, adapter) => {
          await adapter.delete?.(target, { signal });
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
        run: (t, signal, adapter) => adapter.writeFile?.(t, data, { signal }),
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
        run: (target, signal, adapter) =>
          adapter.writeFile?.(target, byPath.get(target) as File, {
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
