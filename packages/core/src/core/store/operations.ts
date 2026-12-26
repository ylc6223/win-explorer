import { mapWithConcurrency } from "../concurrency.js";
import { FinderError, toFinderError } from "../errors.js";
import { normalizeName, uniqueName, validateName } from "../naming.js";
import { basename, dirname, isSameOrAncestor, joinPath, normalizePath } from "../path.js";
import { selectChildNames } from "../selectors.js";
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
    adapter: FileSystemAdapter,
    index: number
  ) => Promise<T | undefined> | undefined;
  /** 将所有成功结果一次性应用到缓存草稿 */
  apply: (fulfilled: Fulfilled<T>[], draft: Draft) => void;
  /** 返回内容受到影响、需要重新校验的目录路径列表 */
  affected: (fulfilled: Fulfilled<T>[]) => string[];
}

/** 将所有成功返回的新条目批量写入草稿 */
const insertAll = (fulfilled: Fulfilled<FileItem>[], draft: Draft) => {
  for (const { value } of fulfilled) insertEntry(draft, value);
};

/** 提取所有成功条目的父目录路径列表 */
const parentsOf = (fulfilled: Fulfilled<FileItem>[]) =>
  fulfilled.map(({ value }) => dirname(value.path));

/** 单条移动/复制任务的规划结果 */
type TransferPlan =
  | { kind: "skip" }
  | { kind: "error"; error: FinderError }
  | { kind: "write"; destination: string }
  | { kind: "replace"; destination: string; backupPath: string };

/** 在不与目标目录已有或本批已占用名称冲突的前提下，生成临时备份文件名 */
function allocateBackupName(base: string, opTag: string, taken: Set<string>): string {
  const prefix = `${base}.~we-replace-${opTag}`;
  if (!taken.has(prefix)) {
    taken.add(prefix);
    return prefix;
  }
  let suffix = 1;
  while (taken.has(`${prefix}-${suffix}`)) {
    suffix++;
  }
  const candidate = `${prefix}-${suffix}`;
  taken.add(candidate);
  return candidate;
}

/**
 * 批量移动/复制前的同步规划阶段：
 * 1. 仅允许替换本批开始前就已存在的同名目标，且每个旧目标最多被替换一次；
 * 2. 若本批内后续条目与前面条目落到同一个目标名，除 skip / rename 外直接判定失败，
 *    避免并发或顺序执行时互相覆盖、误删本批刚写入的条目；
 * 3. 若源路径位于被替换目标内部（如把 `/文档/文档` 替换 `/文档`），直接拒绝执行。
 */

/**
 * 预先找出 `move` / `copy` 到 `dest` 时需要用户决定怎么处理的同名源路径，
 * 也就是 `conflictResolution` 会生效的那些条目。同目录复制固定生成副本、同目录移动直接跳过、
 * 放进自己会直接报错，这三种都不算。界面用它决定要不要弹冲突框。
 * 只读取已加载的缓存，目标目录未加载时返回空数组。
 */
export function previewTransferConflicts(
  state: FinderState,
  paths: readonly string[],
  dest: string
): string[] {
  const target = normalizePath(dest);
  const existing = new Set(selectChildNames(state, target));
  return paths
    .map(normalizePath)
    .filter(
      (from) =>
        dirname(from) !== target && !isCircular(from, target) && existing.has(basename(from))
    );
}

function planTransfers(
  mode: "move" | "copy",
  normalizedPaths: readonly string[],
  dest: string,
  existingNames: readonly string[],
  opts: TransferOptions | undefined,
  opTag: string
): TransferPlan[] {
  const preExisting = new Set(existingNames);
  const taken = new Set(existingNames);
  const claimedByBatch = new Set<string>();

  return normalizedPaths.map((from): TransferPlan => {
    if (mode === "move" && dirname(from) === dest) {
      return { kind: "skip" };
    }
    if (isCircular(from, dest)) {
      return {
        kind: "error",
        error: new FinderError("invalid_target", `Cannot ${mode} ${from} into itself`, {
          path: from,
        }),
      };
    }

    const base = basename(from);
    const defaultTarget = joinPath(dest, base);
    const isSameDir = dirname(from) === dest;
    // 同目录复制始终生成副本，避免覆盖或误删源文件自身
    const resolution =
      mode === "copy"
        ? isSameDir
          ? "rename"
          : (opts?.conflicts?.[from] ?? opts?.conflictResolution ?? "rename")
        : (opts?.conflicts?.[from] ?? opts?.conflictResolution);

    if (claimedByBatch.has(base)) {
      if (resolution === "skip") return { kind: "skip" };
      if (resolution === "rename") {
        const nextName = uniqueName(base, taken);
        taken.add(nextName);
        claimedByBatch.add(nextName);
        return { kind: "write", destination: joinPath(dest, nextName) };
      }
      return {
        kind: "error",
        error: new FinderError(
          "conflict",
          `Batch transfer conflict: "${base}" is already targeted by an earlier item in this batch`,
          { path: defaultTarget }
        ),
      };
    }

    if (preExisting.has(base) && resolution) {
      if (resolution === "skip") return { kind: "skip" };
      if (resolution === "rename") {
        const nextName = uniqueName(base, taken);
        taken.add(nextName);
        claimedByBatch.add(nextName);
        return { kind: "write", destination: joinPath(dest, nextName) };
      }
      if (resolution === "replace") {
        if (isSameOrAncestor(defaultTarget, from)) {
          return {
            kind: "error",
            error: new FinderError(
              "invalid_target",
              `Cannot replace "${defaultTarget}" with its descendant "${from}"`,
              { path: from }
            ),
          };
        }
        const backupName = allocateBackupName(base, opTag, taken);
        claimedByBatch.add(base);
        return {
          kind: "replace",
          destination: defaultTarget,
          backupPath: joinPath(dest, backupName),
        };
      }
    }

    taken.add(base);
    claimedByBatch.add(base);
    return { kind: "write", destination: defaultTarget };
  });
}

/**
 * 安全替换已有目标：先将旧目标改名备份，再写入新条目；
 * - 写入成功：清理备份（清理失败不撤销本次替换，留给用户手动处理）；
 * - 写入失败：将备份改回原名（不传取消信号，避免中断回滚）；若回滚也失败，在错误信息中附带备份路径。
 */
async function executeSafeReplace(
  adapter: FileSystemAdapter,
  destination: string,
  backupPath: string,
  signal: AbortSignal,
  write: () => Promise<FileItem> | undefined,
  onDiskTouched: () => void,
  onReplaced: (path: string) => void
): Promise<FileItem | undefined> {
  if (!adapter.move || !adapter.delete) {
    throw new FinderError("unsupported", "The current adapter cannot replace existing items", {
      path: destination,
    });
  }

  await adapter.move(destination, backupPath, { signal });
  onDiskTouched();

  let produced: FileItem | undefined;
  try {
    produced = await write();
  } catch (writeError) {
    try {
      await adapter.move(backupPath, destination);
    } catch (rollbackError) {
      const primary = toFinderError(writeError, destination);
      const rollback = toFinderError(rollbackError, backupPath);
      throw new FinderError(
        primary.code,
        `${primary.message} (rollback failed: ${rollback.message}; original item preserved at ${backupPath})`,
        { path: destination, cause: writeError }
      );
    }
    throw writeError;
  }

  onReplaced(destination);
  try {
    await adapter.delete(backupPath);
  } catch {
    // 写入已成功，删除备份失败不影响本次替换结果；目标目录会被标记刷新以便用户可见备份文件
  }
  return produced;
}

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
      async (target, index) => spec.run(target, controller.signal, adapter, index)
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
    if (firstError) {
      ctx.options.onError?.(firstError, {
        operation: spec.type,
        locationId,
        paths: result.failed.map((f) => f.path),
      });
    }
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

  const nameRules = { rules: ctx.options.nameRules };

  /** 按 store 的文件名规则整理并校验名称；不合法时返回 `invalid_name` 错误 */
  const checkName = (name: string, path: string): { name: string } | { error: FinderError } => {
    const nameError = validateName(name, nameRules);
    if (nameError) {
      return {
        error: new FinderError("invalid_name", `Invalid name "${name}": ${nameError}`, {
          path,
          nameError,
        }),
      };
    }
    return { name: normalizeName(name, nameRules) };
  };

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
    const checked = checkName(name ?? uniqueName(defaultName, selectChildNames(get(), dir)), dir);
    if ("error" in checked) return Promise.reject(checked.error);
    const finalName = checked.name;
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
      create("createFile", parent, name, ctx.options.defaultNames.file, (path, signal, adapter) =>
        adapter.createFile?.(path, { content, signal })
      ),

    createDirectory: ({ parent, name } = {}) =>
      create(
        "createDirectory",
        parent,
        name,
        ctx.options.defaultNames.directory,
        (path, signal, adapter) => adapter.createDirectory?.(path, { signal })
      ),

    rename: (path, rawName) => {
      const source = normalizePath(path);
      const checked = checkName(rawName, source);
      if ("error" in checked) return Promise.reject(checked.error);
      const newName = checked.name;
      const existing = cacheFor(get()).entries[source];
      if (basename(source) === newName && existing) {
        return Promise.resolve(existing);
      }
      const target = joinPath(dirname(source), newName);
      // 提前用缓存拦下同名，适配器在目标已存在时抛出的 exists 仍是最后一道保护
      if (selectChildNames(get(), dirname(source)).includes(newName)) {
        return Promise.reject(
          new FinderError("exists", `Already exists: ${target}`, { path: target })
        );
      }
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
      const normalizedPaths = paths.map(normalizePath);
      const opTag = `op${ctx.opSeq + 1}`;
      const plans = planTransfers(
        "move",
        normalizedPaths,
        dest,
        selectChildNames(get(), dest),
        opts,
        opTag
      );
      const replacedTargets = new Set<string>();
      let touchedDest = false;
      return runOperation<FileItem>({
        type: "move",
        capability: "move",
        targets: normalizedPaths,
        run: async (from, signal, adapter, index): Promise<FileItem | undefined> => {
          const plan = plans[index] as TransferPlan;
          if (plan.kind === "skip") return undefined;
          if (plan.kind === "error") throw plan.error;
          if (plan.kind === "replace") {
            return executeSafeReplace(
              adapter,
              plan.destination,
              plan.backupPath,
              signal,
              () => adapter.move?.(from, plan.destination, { signal }),
              () => {
                touchedDest = true;
              },
              (target) => {
                replacedTargets.add(target);
              }
            );
          }
          return adapter.move?.(from, plan.destination, { signal });
        },
        apply: (fulfilled, draft) => {
          if (replacedTargets.size > 0) {
            removeSubtrees(draft, replacedTargets);
          }
          moveSubtrees(draft, new Map(fulfilled.map((f) => [f.target, f.value])));
        },
        affected: (fulfilled) => [
          ...fulfilled.map((f) => dirname(f.target)),
          ...(fulfilled.length > 0 || touchedDest ? [dest] : []),
        ],
      });
    },

    copy: (paths, toDir, opts) => {
      const dest = normalizePath(toDir);
      const normalizedPaths = paths.map(normalizePath);
      const opTag = `op${ctx.opSeq + 1}`;
      const plans = planTransfers(
        "copy",
        normalizedPaths,
        dest,
        selectChildNames(get(), dest),
        opts,
        opTag
      );
      const replacedTargets = new Set<string>();
      let touchedDest = false;
      return runOperation<FileItem>({
        type: "copy",
        capability: "copy",
        targets: normalizedPaths,
        run: async (from, signal, adapter, index): Promise<FileItem | undefined> => {
          const plan = plans[index] as TransferPlan;
          if (plan.kind === "skip") return undefined;
          if (plan.kind === "error") throw plan.error;
          if (plan.kind === "replace") {
            return executeSafeReplace(
              adapter,
              plan.destination,
              plan.backupPath,
              signal,
              () => adapter.copy?.(from, plan.destination, { signal }),
              () => {
                touchedDest = true;
              },
              (target) => {
                replacedTargets.add(target);
              }
            );
          }
          return adapter.copy?.(from, plan.destination, { signal });
        },
        apply: (fulfilled, draft) => {
          if (replacedTargets.size > 0) {
            removeSubtrees(draft, replacedTargets);
          }
          insertAll(fulfilled, draft);
        },
        affected: (fulfilled) => (fulfilled.length > 0 || touchedDest ? [dest] : []),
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
      const taken = new Set(selectChildNames(get(), dest));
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
