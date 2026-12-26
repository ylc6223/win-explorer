import type { StoreApi } from "zustand/vanilla";

import type { SelectionMode } from "../config.js";
import type { FinderError } from "../errors.js";
import type { NameRules } from "../naming.js";
import type { FileSystemAdapter, Location, Unsubscribe } from "../types.js";
import { EMPTY_CACHE, type FinderState, type LocationCache, type OperationType } from "./state.js";

/** 出错的是哪一类操作：文件写操作，或者读取目录、搜索、粘贴 */
export type FinderOperation = OperationType | "list" | "search" | "paste";

/** `onError` 附带的上下文，说明错误发生在哪个操作、哪个位置、涉及哪些路径 */
export interface FinderErrorContext {
  /** 出错的操作 */
  operation: FinderOperation;
  /** 发生错误的挂载位置 ID */
  locationId: string;
  /** 出错的路径（批量操作时为全部失败的路径） */
  paths: readonly string[];
}

/** 批量文件操作的汇总结果 */
export interface OperationResult {
  /** 操作成功的路径列表（例如创建、移动或复制后的目标路径） */
  ok: string[];
  /** 操作失败的条目及对应错误 */
  failed: { path: string; error: FinderError }[];
}

/** 文件操作完成后的通知事件载荷 */
export interface OperationEvent {
  /** 操作类型 */
  type: OperationType;
  /** 发生操作的挂载位置 ID */
  locationId: string;
  /** 原始目标路径列表 */
  targets: string[];
  /** 操作汇总结果 */
  result: OperationResult;
}

/** Store 生命周期与事件回调 */
export interface StoreCallbacks {
  /** 发生非中止类错误时触发；批量操作每批只报告第一个错误，`context.paths` 列出全部失败路径 */
  onError?: (error: FinderError, context: FinderErrorContext) => void;
  /** 文件写操作完成时触发 */
  onOperation?: (event: OperationEvent) => void;
}

/** 经过默认值填充后的 Store 内部运行配置 */
export interface ResolvedOptions extends StoreCallbacks {
  /** 批量文件操作的最大并发数 */
  concurrency: number;
  /** 远程搜索的防抖延迟（毫秒） */
  searchDebounceMs: number;
  /** 新建和重命名使用的文件名规则 */
  nameRules: NameRules;
  /** 未指定名称时新建文件、文件夹使用的默认名称 */
  defaultNames: { file: string; directory: string };
  /** 选择模式，所有改变选区的动作都遵守它 */
  selectionMode: SelectionMode;
}

/** 记录某个目录正在进行的加载请求，用于去重与取消竞态 */
interface Inflight {
  controller: AbortController;
  seq: number;
  promise: Promise<void>;
}

/** 仅在闭包内部维护的可变运行时上下文，不暴露给外部响应式状态 */
export interface StoreContext {
  /** 按 `locationId:path` 索引的在途目录加载请求 */
  inflight: Map<string, Inflight>;
  /** 目录请求递增序号，用于丢弃过期响应 */
  seq: number;
  /** 文件写操作递增序号，用于生成 `pendingOperations` 键 */
  opSeq: number;
  /** 搜索防抖定时器与在途取消控制器 */
  search: {
    timer?: ReturnType<typeof setTimeout>;
    controller?: AbortController;
  };
  /** 当前位置的 `adapter.watch` 取消订阅函数 */
  watchUnsub?: Unsubscribe;
  /** 按 locationId 隔离的延迟刷新路径：同盘有写操作在途时暂存，待该盘最后一个写操作结束后统一处理 */
  deferredInvalidations: Map<string, Set<string>>;
  /** Store 运行配置 */
  options: ResolvedOptions;
}

/** 创建一份新的 Store 内部运行时上下文 */
export function createStoreContext(options: ResolvedOptions): StoreContext {
  return {
    inflight: new Map(),
    seq: 0,
    opSeq: 0,
    search: {},
    deferredInvalidations: new Map(),
    options,
  };
}

/** Zustand `setState` 类型别名 */
export type SetState = StoreApi<FinderState>["setState"];
/** Zustand `getState` 类型别名 */
export type GetState = StoreApi<FinderState>["getState"];

/** 生成在途目录请求的唯一键 */
export function inflightKey(locationId: string, path: string): string {
  return `${locationId}:${path}`;
}

/** 根据 ID 查找挂载位置，不存在时抛出异常 */
export function locationOf(
  state: FinderState,
  locationId: string = state.currentLocationId
): Location {
  const location = state.locations.find((l) => l.id === locationId);
  if (!location) {
    throw new Error(`Unknown location: ${locationId}`);
  }
  return location;
}

/** 获取指定位置对应的文件系统适配器 */
export function adapterFor(state: FinderState, locationId?: string): FileSystemAdapter {
  return locationOf(state, locationId).adapter;
}

/** 获取指定位置的本地缓存对象（尚未初始化时返回空壳对象） */
export function cacheFor(
  state: FinderState,
  locationId: string = state.currentLocationId
): LocationCache {
  return state.cache[locationId] ?? EMPTY_CACHE;
}

/** 判断指定挂载位置是否仍有在途文件写操作 */
export function hasPendingOperationsFor(state: FinderState, locationId: string): boolean {
  return Object.values(state.pendingOperations).some((op) => op.locationId === locationId);
}

/** 将指定挂载位置的待刷新路径记入延迟队列 */
export function deferInvalidation(
  ctx: StoreContext,
  locationId: string,
  paths: Iterable<string>
): void {
  let set = ctx.deferredInvalidations.get(locationId);
  if (!set) {
    set = new Set();
    ctx.deferredInvalidations.set(locationId, set);
  }
  for (const path of paths) {
    set.add(path);
  }
}

/** 取出并清空指定挂载位置的延迟刷新路径集合 */
export function takeDeferredInvalidations(ctx: StoreContext, locationId: string): Set<string> {
  const existing = ctx.deferredInvalidations.get(locationId);
  if (!existing) return new Set();
  ctx.deferredInvalidations.delete(locationId);
  return existing;
}
