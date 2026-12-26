import { MemoryAdapter } from "./memoryAdapter.js";
import type { MemoryAdapterOptions, MemoryPersistence } from "./memoryAdapter.js";

/** 持久化快照默认使用的 Storage 键名 */
export const DEFAULT_STORAGE_KEY = "win-explorer";

/** 将 `MemoryAdapter` 的快照持久化到任意 Web `Storage`（如 `localStorage`、`sessionStorage`） */
export function storagePersist(storage: Storage, key: string): MemoryPersistence {
  return {
    load: () => storage.getItem(key),
    save: (json) => {
      storage.setItem(key, json);
    },
  };
}

/** 基于 Web Storage 持久化的内存适配器配置项 */
export interface StorageAdapterOptions extends Omit<MemoryAdapterOptions, "persist" | "fs"> {
  /** 存储键名，默认为 `"win-explorer"` */
  key?: string;
  /** 指定使用的 `Storage` 实例；省略时使用对应工厂方法默认的浏览器存储 */
  storage?: Storage;
}

/** 创建持久化到指定 `Storage` 的 `MemoryAdapter`（当运行环境不支持 Storage 时自动降级为纯内存） */
export function createStorageAdapter(
  storage: Storage | undefined,
  options: StorageAdapterOptions = {}
): MemoryAdapter {
  const { key = DEFAULT_STORAGE_KEY, storage: override, ...rest } = options;
  const target = override ?? storage;
  return new MemoryAdapter({
    ...rest,
    persist: target ? storagePersist(target, key) : undefined,
  });
}

/** 安全获取全局环境下的 `sessionStorage` 或 `localStorage` */
const globalStorage = (name: "sessionStorage" | "localStorage") =>
  typeof globalThis === "undefined"
    ? undefined
    : (globalThis as unknown as Record<string, Storage | undefined>)[name];

/** 创建持久化到 `sessionStorage` 的 `MemoryAdapter`（刷新页面后仍保留数据） */
export function createSessionStorageAdapter(options: StorageAdapterOptions = {}): MemoryAdapter {
  return createStorageAdapter(globalStorage("sessionStorage"), options);
}

/** 创建持久化到 `localStorage` 的 `MemoryAdapter`（跨会话长期保留数据） */
export function createLocalStorageAdapter(options: StorageAdapterOptions = {}): MemoryAdapter {
  return createStorageAdapter(globalStorage("localStorage"), options);
}
