/**
 * @win-explorer/core/memory
 * 基于内存的虚拟文件系统与持久化适配器（适用于测试、原型开发与纯前端沙箱场景）。
 */

export {
  MemoryAdapter,
  type MemoryAdapterOptions,
  type MemoryPersistence,
} from "./adapters/memory/memoryAdapter.js";
export {
  createLocalStorageAdapter,
  createSessionStorageAdapter,
  createStorageAdapter,
  DEFAULT_STORAGE_KEY,
  type StorageAdapterOptions,
  storagePersist,
} from "./adapters/memory/persist.js";
export {
  type SeedTree,
  type VfsContent,
  type VfsSnapshot,
  VirtualFS,
  type VirtualFSOptions,
} from "./adapters/memory/virtualFs.js";
