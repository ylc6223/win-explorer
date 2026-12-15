import { FinderError } from "../../src/core/errors.js";
import type { FileSystemAdapter } from "../../src/core/types.js";

/** 可注入故障的适配器写方法名称 */
export type FaultableMethod =
  | "move"
  | "copy"
  | "delete"
  | "createFile"
  | "createDirectory"
  | "writeFile";

/** 单条故障注入规则 */
export interface FaultRule {
  /** 匹配的方法名 */
  method: FaultableMethod;
  /** 可选：匹配第一个路径参数（如 move/copy 的 from，或 delete/create 的 path） */
  from?: string | RegExp;
  /** 可选：匹配第二个路径参数（如 move/copy 的 to） */
  to?: string | RegExp;
  /** 可选：自定义参数匹配函数 */
  when?: (args: readonly unknown[]) => boolean;
  /** 触发时抛出的错误（默认抛出 unknown 类型的 FinderError） */
  error?: Error;
  /** 是否仅触发一次（默认每次命中都触发） */
  once?: boolean;
}

/** 故障适配器记录的单次方法调用 */
export interface RecordedCall {
  method: FaultableMethod;
  args: readonly unknown[];
}

export interface FaultyAdapterOptions {
  /** 故障注入规则列表 */
  rules?: FaultRule[];
  /** 隐藏底层适配器的指定可选方法，用于模拟不支持某项能力的适配器 */
  omit?: readonly (keyof FileSystemAdapter)[];
}

export interface FaultyAdapterHandle {
  /** 包装后的适配器实例 */
  adapter: FileSystemAdapter;
  /** 所有被拦截记录的写方法调用历史 */
  calls: RecordedCall[];
}

function matchPath(expected: string | RegExp | undefined, actual: unknown): boolean {
  if (expected === undefined) return true;
  if (typeof actual !== "string") return false;
  return typeof expected === "string" ? actual === expected : expected.test(actual);
}

/**
 * 包装一个真实适配器（通常是 `MemoryAdapter`），按规则在指定调用上注入失败，
 * 用于复现“先改名/先删除后写入失败”“回滚失败”“清理备份失败”等异常路径。
 */
export function createFaultyAdapter(
  inner: FileSystemAdapter,
  options: FaultyAdapterOptions = {}
): FaultyAdapterHandle {
  const calls: RecordedCall[] = [];
  const omitted = new Set<keyof FileSystemAdapter>(options.omit ?? []);
  const consumed = new WeakSet<FaultRule>();
  const rules = options.rules ?? [];

  function findMatchingRule(method: FaultableMethod, args: readonly unknown[]): FaultRule | null {
    for (const rule of rules) {
      if (rule.method !== method) continue;
      if (rule.once && consumed.has(rule)) continue;
      if (!matchPath(rule.from, args[0])) continue;
      if (!matchPath(rule.to, args[1])) continue;
      if (rule.when && !rule.when(args)) continue;
      if (rule.once) consumed.add(rule);
      return rule;
    }
    return null;
  }

  function wrap<K extends FaultableMethod>(method: K): FileSystemAdapter[K] {
    if (omitted.has(method)) return undefined;
    const original = inner[method];
    if (typeof original !== "function") return undefined;
    const fn = (...args: unknown[]) => {
      calls.push({ method, args });
      const rule = findMatchingRule(method, args);
      if (rule) {
        return Promise.reject(
          rule.error ?? new FinderError("unknown", `Injected ${method} failure`)
        );
      }
      return (original as (...a: unknown[]) => unknown).apply(inner, args);
    };
    return fn as FileSystemAdapter[K];
  }

  const adapter: FileSystemAdapter = {
    list: (path, opts) => inner.list(path, opts),
  };

  if (inner.stat && !omitted.has("stat")) {
    const stat = inner.stat.bind(inner);
    adapter.stat = (path, opts) => stat(path, opts);
  }
  if (inner.readFile && !omitted.has("readFile")) {
    const readFile = inner.readFile.bind(inner);
    adapter.readFile = (path, opts) => readFile(path, opts);
  }
  if (inner.getDownloadUrl && !omitted.has("getDownloadUrl")) {
    const getDownloadUrl = inner.getDownloadUrl.bind(inner);
    adapter.getDownloadUrl = (path, opts) => getDownloadUrl(path, opts);
  }
  if (inner.search && !omitted.has("search")) {
    const search = inner.search.bind(inner);
    adapter.search = (query, opts) => search(query, opts);
  }
  if (inner.watch && !omitted.has("watch")) {
    const watch = inner.watch.bind(inner);
    adapter.watch = (cb) => watch(cb);
  }
  if (inner.dispose && !omitted.has("dispose")) {
    const dispose = inner.dispose.bind(inner);
    adapter.dispose = () => dispose();
  }

  const faultableMethods: FaultableMethod[] = [
    "move",
    "copy",
    "delete",
    "createFile",
    "createDirectory",
    "writeFile",
  ];
  for (const method of faultableMethods) {
    const wrapped = wrap(method);
    if (wrapped) {
      (adapter as unknown as Record<string, unknown>)[method] = wrapped;
    }
  }

  return { adapter, calls };
}
