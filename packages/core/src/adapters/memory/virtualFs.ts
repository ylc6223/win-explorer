import { FinderError } from "../../core/errors.js";
import {
  basename,
  dirname,
  isSameOrAncestor,
  joinPath,
  normalizePath,
  rebasePath,
} from "../../core/path.js";
import type { FileItem, Unsubscribe } from "../../core/types.js";

/** 用于初始化 `VirtualFS` 的嵌套对象字面量：字符串表示文件内容，嵌套对象表示子目录 */
export interface SeedTree {
  [name: string]: string | SeedTree;
}

/** `VirtualFS` 可序列化的快照结构 */
export interface VfsSnapshot {
  /** 快照格式版本号 */
  v: 1;
  /**
   * 除根目录外的所有节点。文件内容以 base64 保存在 `data` 中，保证二进制原样往返；
   * `content` 是早期只存文本的旧快照字段，读取时仍然兼容。
   */
  nodes: { item: FileItem; data?: string; content?: string }[];
}

/** 文件内容：字符串按 UTF-8 编码后保存，二进制按原始字节保存 */
export type VfsContent = string | Uint8Array;

/** 内部存储的单个文件系统节点 */
interface VfsNode {
  item: FileItem;
  content?: Uint8Array;
}

/** `VirtualFS` 构造配置 */
export interface VirtualFSOptions {
  /** 初始目录树数据 */
  seed?: SeedTree;
  /** 从既有快照恢复数据（优先级高于 `seed`） */
  snapshot?: VfsSnapshot;
  /** 自定义时钟函数（主要用于单元测试固定时间戳） */
  now?: () => number;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const toBytes = (content: VfsContent): Uint8Array =>
  typeof content === "string" ? encoder.encode(content) : content;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * 同步内存虚拟文件系统。
 * 内部维护 `父目录 -> 子项名称集合` 索引，避免路径查询依赖字符串前缀扫描；所有错误均抛出 `FinderError`。
 */
export class VirtualFS {
  private readonly nodes = new Map<string, VfsNode>();
  private readonly children = new Map<string, Set<string>>();
  private readonly listeners = new Set<(dirPath: string) => void>();
  private readonly now: () => number;

  constructor(options: VirtualFSOptions = {}) {
    this.now = options.now ?? (() => Date.now());
    this.addNode({ item: { path: "/", name: "", kind: "directory" } });
    if (options.snapshot) {
      this.loadSnapshot(options.snapshot);
    } else if (options.seed) {
      this.seed("/", options.seed);
    }
  }

  /** 从 JSON 字符串反序列化恢复 `VirtualFS` 实例 */
  static fromJSON(
    json: string,
    options: Omit<VirtualFSOptions, "snapshot" | "seed"> = {}
  ): VirtualFS {
    const snapshot = JSON.parse(json) as VfsSnapshot;
    if (snapshot?.v !== 1 || !Array.isArray(snapshot.nodes)) {
      throw new FinderError("unknown", "Invalid VirtualFS snapshot");
    }
    return new VirtualFS({ ...options, snapshot });
  }

  /** 导出当前文件系统状态为可序列化快照 */
  toJSON(): VfsSnapshot {
    const nodes: VfsSnapshot["nodes"] = [];
    for (const [path, node] of this.nodes) {
      if (path === "/") continue;
      nodes.push(
        node.content === undefined
          ? { item: node.item }
          : { item: node.item, data: bytesToBase64(node.content) }
      );
    }
    return { v: 1, nodes };
  }

  /** 订阅目录变更事件（回调参数为发生变化的目录路径） */
  subscribe(listener: (dirPath: string) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  get(path: string): FileItem | undefined {
    return this.nodes.get(normalizePath(path))?.item;
  }

  stat(path: string): FileItem {
    return this.require(path).item;
  }

  list(path: string): FileItem[] {
    const dir = this.require(path);
    if (dir.item.kind !== "directory") {
      throw new FinderError("not_found", `Not a directory: ${path}`, { path });
    }
    const names = this.children.get(dir.item.path) ?? new Set();
    const items: FileItem[] = [];
    for (const name of names) {
      const child = this.nodes.get(joinPath(dir.item.path, name));
      if (child) items.push(child.item);
    }
    return items;
  }

  createDirectory(path: string): FileItem {
    const target = normalizePath(path);
    this.assertCreatable(target);
    const item: FileItem = {
      path: target,
      name: basename(target),
      kind: "directory",
      modifiedAt: this.now(),
      createdAt: this.now(),
    };
    this.addNode({ item });
    this.emit(dirname(target));
    return item;
  }

  /** 创建文件；`mimeType` 省略时不记录类型 */
  createFile(path: string, content: VfsContent = "", mimeType?: string): FileItem {
    const target = normalizePath(path);
    this.assertCreatable(target);
    const bytes = toBytes(content);
    const item = this.makeFileItem(target, bytes, mimeType);
    this.addNode({ item, content: bytes });
    this.emit(dirname(target));
    return item;
  }

  /** 写入文件（不存在则创建）；`mimeType` 省略时保留原有类型 */
  write(path: string, content: VfsContent, mimeType?: string): FileItem {
    const target = normalizePath(path);
    const existing = this.nodes.get(target);
    if (existing?.item.kind === "directory") {
      throw new FinderError("exists", `Is a directory: ${target}`, {
        path: target,
      });
    }
    if (!existing) {
      return this.createFile(target, content, mimeType);
    }
    const bytes = toBytes(content);
    const item: FileItem = {
      ...existing.item,
      size: bytes.byteLength,
      modifiedAt: this.now(),
      ...(mimeType ? { mimeType } : {}),
    };
    this.nodes.set(target, { item, content: bytes });
    this.emit(dirname(target));
    return item;
  }

  /** 按 UTF-8 读取文件文本 */
  read(path: string): string {
    return decoder.decode(this.readBytes(path));
  }

  /** 读取文件原始字节 */
  readBytes(path: string): Uint8Array {
    const node = this.require(path);
    if (node.item.kind === "directory") {
      throw new FinderError("unknown", `Is a directory: ${path}`, { path });
    }
    return node.content ?? new Uint8Array();
  }

  delete(path: string): void {
    const target = normalizePath(path);
    if (target === "/") {
      throw new FinderError("permission", "Cannot delete the root directory", {
        path: target,
      });
    }
    this.require(target);
    for (const descendant of this.subtree(target)) {
      this.removeNode(descendant);
    }
    this.emit(dirname(target));
  }

  move(from: string, to: string): FileItem {
    const source = normalizePath(from);
    const target = normalizePath(to);
    const node = this.require(source);
    if (source === "/") {
      throw new FinderError("permission", "Cannot move the root directory", {
        path: source,
      });
    }
    if (isSameOrAncestor(source, target)) {
      throw new FinderError("unknown", `Cannot move ${source} into itself`, {
        path: source,
      });
    }
    this.assertCreatable(target);
    const moved: [string, VfsNode][] = [];
    for (const descendant of this.subtree(source)) {
      const existing = this.nodes.get(descendant) as VfsNode;
      moved.push([rebasePath(descendant, source, target), existing]);
      this.removeNode(descendant);
    }
    for (const [path, existing] of moved) {
      this.addNode({
        item: { ...existing.item, path, name: basename(path) },
        content: existing.content,
      });
    }
    const result = this.nodes.get(target) as VfsNode;
    result.item = { ...result.item, modifiedAt: this.now() };
    this.emit(dirname(source));
    if (dirname(target) !== dirname(source)) this.emit(dirname(target));
    return node.item.kind === "directory" ? result.item : result.item;
  }

  copy(from: string, to: string): FileItem {
    const source = normalizePath(from);
    const target = normalizePath(to);
    this.require(source);
    if (isSameOrAncestor(source, target)) {
      throw new FinderError("unknown", `Cannot copy ${source} into itself`, {
        path: source,
      });
    }
    this.assertCreatable(target);
    const copies: [string, VfsNode][] = [];
    for (const descendant of this.subtree(source)) {
      copies.push([rebasePath(descendant, source, target), this.nodes.get(descendant) as VfsNode]);
    }
    const timestamp = this.now();
    for (const [path, existing] of copies) {
      this.addNode({
        item: {
          ...existing.item,
          path,
          name: basename(path),
          createdAt: timestamp,
          modifiedAt: timestamp,
        },
        content: existing.content,
      });
    }
    this.emit(dirname(target));
    return (this.nodes.get(target) as VfsNode).item;
  }

  search(query: string, root = "/"): FileItem[] {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    const base = normalizePath(root);
    const results: FileItem[] = [];
    for (const path of this.subtree(base)) {
      if (path === base) continue;
      const node = this.nodes.get(path) as VfsNode;
      if (node.item.name.toLowerCase().includes(needle)) {
        results.push(node.item);
      }
    }
    return results;
  }

  // ---- 内部辅助方法 -------------------------------------------------------

  private seed(base: string, tree: SeedTree) {
    for (const [name, value] of Object.entries(tree)) {
      const path = joinPath(base, name);
      if (typeof value === "string") {
        const bytes = encoder.encode(value);
        this.addNode({ item: this.makeFileItem(path, bytes), content: bytes });
      } else {
        this.addNode({
          item: {
            path,
            name,
            kind: "directory",
            modifiedAt: this.now(),
            createdAt: this.now(),
          },
        });
        this.seed(path, value);
      }
    }
  }

  private loadSnapshot(snapshot: VfsSnapshot) {
    const sorted = [...snapshot.nodes].sort((a, b) => a.item.path.length - b.item.path.length);
    for (const node of sorted) {
      const path = normalizePath(node.item.path);
      if (path === "/") continue;
      this.ensureParents(path);
      const content =
        node.data !== undefined
          ? base64ToBytes(node.data)
          : node.content !== undefined
            ? encoder.encode(node.content)
            : undefined;
      this.addNode({ item: { ...node.item, path, name: basename(path) }, content });
    }
  }

  private ensureParents(path: string) {
    const parent = dirname(path);
    if (parent === "/" || this.nodes.has(parent)) return;
    this.ensureParents(parent);
    this.addNode({
      item: { path: parent, name: basename(parent), kind: "directory" },
    });
  }

  private makeFileItem(path: string, content: Uint8Array, mimeType?: string): FileItem {
    return {
      path,
      name: basename(path),
      kind: "file",
      size: content.byteLength,
      modifiedAt: this.now(),
      createdAt: this.now(),
      ...(mimeType ? { mimeType } : {}),
    };
  }

  private require(path: string): VfsNode {
    const node = this.nodes.get(normalizePath(path));
    if (!node) {
      throw new FinderError("not_found", `Not found: ${path}`, { path });
    }
    return node;
  }

  private assertCreatable(target: string) {
    if (target === "/") {
      throw new FinderError("exists", "Root already exists", { path: target });
    }
    if (this.nodes.has(target)) {
      throw new FinderError("exists", `Already exists: ${target}`, {
        path: target,
      });
    }
    const parent = this.nodes.get(dirname(target));
    if (!parent) {
      throw new FinderError("not_found", `Parent directory not found: ${dirname(target)}`, {
        path: target,
      });
    }
    if (parent.item.kind !== "directory") {
      throw new FinderError("not_found", `Parent is not a directory: ${dirname(target)}`, {
        path: target,
      });
    }
  }

  private addNode(node: VfsNode) {
    const path = node.item.path;
    this.nodes.set(path, node);
    if (path !== "/") {
      const parent = dirname(path);
      let names = this.children.get(parent);
      if (!names) {
        names = new Set();
        this.children.set(parent, names);
      }
      names.add(node.item.name);
    }
    if (node.item.kind === "directory" && !this.children.has(path)) {
      this.children.set(path, new Set());
    }
  }

  private removeNode(path: string) {
    const node = this.nodes.get(path);
    if (!node) return;
    this.nodes.delete(path);
    this.children.delete(path);
    this.children.get(dirname(path))?.delete(node.item.name);
  }

  /** 后序深度优先遍历 `root` 及其所有后代路径（子项先于父项，便于安全删除） */
  private subtree(root: string): string[] {
    const result: string[] = [];
    const visit = (path: string) => {
      const names = this.children.get(path);
      if (names) {
        for (const name of names) visit(joinPath(path, name));
      }
      result.push(path);
    };
    visit(root);
    return result;
  }

  private emit(dirPath: string) {
    for (const listener of this.listeners) listener(dirPath);
  }
}
