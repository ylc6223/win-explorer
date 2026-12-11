import { blobToText } from "../../core/blob.js";
import { FinderError, throwIfAborted } from "../../core/errors.js";
import type {
  CreateFileOptions,
  FileItem,
  FileSystemAdapter,
  ListOptions,
  ListResult,
  RequestOptions,
  SearchOptions,
  Unsubscribe,
  WatchEvent,
} from "../../core/types.js";
import { VirtualFS } from "./virtualFs.js";
import type { SeedTree } from "./virtualFs.js";

/** 内存适配器持久化后端接口 */
export interface MemoryPersistence {
  /** 读取已保存的 JSON 快照字符串，不存在时返回 `null` */
  load(): string | null;
  /** 保存最新的 JSON 快照字符串 */
  save(json: string): void;
}

/** `MemoryAdapter` 构造配置 */
export interface MemoryAdapterOptions {
  /** 共享同一份底层 `VirtualFS` 实例（多适配器间可通过 `watch` 保持实时同步） */
  fs?: VirtualFS;
  /** 初始目录树数据；当 `persist.load()` 返回有效快照时会被忽略 */
  seed?: SeedTree;
  /** 持久化策略：构造时加载快照，每次写入变更后自动保存 */
  persist?: MemoryPersistence;
  /** 模拟每次操作的网络延迟（毫秒，支持响应 `signal` 取消） */
  latency?: number;
  /** 模拟随机报错概率（0 ~ 1，用于检验错误提示与回滚） */
  failRate?: number;
  /** `list` 分页大小；设置大于 0 的值时启用游标分页 */
  pageSize?: number;
}

/**
 * 基于内存的文件系统适配器。
 * 完整实现了 `FileSystemAdapter` 的全部可选方法，可作为适配器契约的参考实现与测试替身。
 */
export class MemoryAdapter implements FileSystemAdapter {
  readonly fs: VirtualFS;
  private readonly latency: number;
  private readonly failRate: number;
  private readonly pageSize: number | undefined;

  constructor(options: MemoryAdapterOptions = {}) {
    this.latency = options.latency ?? 0;
    this.failRate = options.failRate ?? 0;
    this.pageSize = options.pageSize;
    this.fs = options.fs ?? createFs(options);
    if (options.persist) {
      const persist = options.persist;
      this.fs.subscribe(() => {
        persist.save(JSON.stringify(this.fs.toJSON()));
      });
    }
  }

  async list(path: string, opts: ListOptions = {}): Promise<ListResult> {
    await this.wait(opts, path);
    const items = this.fs.list(path);
    if (this.pageSize === undefined || this.pageSize <= 0) return { items };
    const start = opts.cursor ? Math.trunc(Number(opts.cursor)) : 0;
    const page = items.slice(start, start + this.pageSize);
    const next = start + this.pageSize;
    return next < items.length ? { items: page, cursor: String(next) } : { items: page };
  }

  async stat(path: string, opts: RequestOptions = {}): Promise<FileItem> {
    await this.wait(opts, path);
    return this.fs.stat(path);
  }

  async createDirectory(path: string, opts: RequestOptions = {}): Promise<FileItem> {
    await this.wait(opts, path);
    return this.fs.createDirectory(path);
  }

  async createFile(path: string, opts: CreateFileOptions = {}): Promise<FileItem> {
    await this.wait(opts, path);
    return this.fs.createFile(path, await toText(opts.content));
  }

  async delete(path: string, opts: RequestOptions = {}): Promise<void> {
    await this.wait(opts, path);
    this.fs.delete(path);
  }

  async move(from: string, to: string, opts: RequestOptions = {}): Promise<FileItem> {
    await this.wait(opts, from);
    return this.fs.move(from, to);
  }

  async copy(from: string, to: string, opts: RequestOptions = {}): Promise<FileItem> {
    await this.wait(opts, from);
    return this.fs.copy(from, to);
  }

  async readFile(path: string, opts: RequestOptions = {}): Promise<Blob> {
    await this.wait(opts, path);
    const item = this.fs.stat(path);
    return new Blob([this.fs.read(path)], {
      type: item.mimeType ?? "text/plain",
    });
  }

  async writeFile(path: string, data: Blob | string, opts: RequestOptions = {}): Promise<FileItem> {
    await this.wait(opts, path);
    return this.fs.write(path, await toText(data));
  }

  async search(query: string, opts: SearchOptions = {}): Promise<FileItem[]> {
    await this.wait(opts, opts.path);
    return this.fs.search(query, opts.path ?? "/");
  }

  watch(callback: (event: WatchEvent) => void): Unsubscribe {
    return this.fs.subscribe((path) => {
      callback({ type: "changed", path });
    });
  }

  /** 模拟延迟、响应取消信号并按概率注入随机失败 */
  private async wait(opts: RequestOptions, path?: string) {
    throwIfAborted(opts.signal, path);
    if (this.latency > 0) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          opts.signal?.removeEventListener("abort", onAbort);
          resolve();
        }, this.latency);
        const onAbort = () => {
          clearTimeout(timer);
          reject(new FinderError("aborted", "Operation aborted", { path }));
        };
        opts.signal?.addEventListener("abort", onAbort, { once: true });
      });
    }
    if (this.failRate > 0 && Math.random() < this.failRate) {
      throw new FinderError("unknown", "Simulated adapter failure", { path });
    }
  }
}

/** 优先从持久化快照恢复 `VirtualFS`，快照损坏或不存在时回退到 `seed` 初始化 */
function createFs(options: MemoryAdapterOptions): VirtualFS {
  const stored = options.persist?.load();
  if (stored) {
    try {
      return VirtualFS.fromJSON(stored);
    } catch {
      // 快照损坏时静默降级到 seed 数据
    }
  }
  return new VirtualFS({ seed: options.seed });
}

/** 将可选的 Blob 或字符串统一转换为文本内容 */
async function toText(data: Blob | string | undefined): Promise<string> {
  return data === undefined ? "" : blobToText(data);
}
