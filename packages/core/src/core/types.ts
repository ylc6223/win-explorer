/** 节点权限信息（缺省时视为全部允许） */
export interface FilePermissions {
  /** 是否可读 */
  canRead: boolean;
  /** 是否可写 */
  canWrite: boolean;
  /** 是否可删除 */
  canDelete: boolean;
  /** 是否可重命名 */
  canRename: boolean;
}

/**
 * 文件或目录条目。
 * `path` 是整个核心库中条目的唯一标识，必须经过规范化处理（以 `/` 开头、无末尾斜杠，根目录为 `/`）。
 */
export interface FileItem {
  /** 规范化后的绝对路径（唯一标识） */
  path: string;
  /** 文件或目录名称 */
  name: string;
  /** 条目类型：文件或目录 */
  kind: "file" | "directory";
  /** 文件大小（字节） */
  size?: number;
  /** 最后修改时间（Unix 毫秒时间戳） */
  modifiedAt?: number;
  /** 创建时间（Unix 毫秒时间戳） */
  createdAt?: number;
  /** MIME 类型 */
  mimeType?: string;
  /** 缩略图地址（通常由后端生成返回） */
  thumbnailUrl?: string;
  /** 权限信息（缺省时视为全部允许） */
  permissions?: Partial<FilePermissions>;
  /** 文件夹是否包含子目录（用于目录树决定是否显示展开箭头） */
  hasChildren?: boolean;
  /** ETag / 版本号（用于缓存校验与冲突检测） */
  etag?: string;
  /** 适配器自定义扩展数据（如后端 ID、句柄等） */
  meta?: Record<string, unknown>;
}

/** 适配器异步请求的通用选项 */
export interface RequestOptions {
  /** 用于取消异步请求的信号 */
  signal?: AbortSignal;
}

/** 列出目录内容时的请求选项 */
export interface ListOptions extends RequestOptions {
  /** 分页游标，用于拉取下一页内容 */
  cursor?: string;
}

/** 列出目录内容的返回结果 */
export interface ListResult {
  /** 当前页包含的文件与目录列表 */
  items: FileItem[];
  /** 存在更多分页时返回的游标，传回 `list` 可继续加载 */
  cursor?: string;
}

/** 创建文件时的请求选项 */
export interface CreateFileOptions extends RequestOptions {
  /** 初始文件内容（字符串或 Blob） */
  content?: Blob | string;
}

/** 搜索文件时的请求选项 */
export interface SearchOptions extends RequestOptions {
  /** 将搜索范围限定在指定目录内（递归） */
  path?: string;
}

/** 文件系统变更监听事件 */
export interface WatchEvent {
  /** 事件类型：目录内容发生变化 */
  type: "changed";
  /** 内容发生变化的目录路径 */
  path: string;
}

/** 取消订阅函数 */
export type Unsubscribe = () => void;

/**
 * 可插拔的文件系统数据源适配器。
 * 仅 `list` 为必选方法；其余方法均为可选，核心引擎会根据方法是否存在自动推导对应能力（参见 `getCapabilities`）。
 *
 * 实现约束：
 * - 传入的路径均已规范化，返回的条目路径也必须保持规范化。
 * - 发生错误时抛出 `FinderError`（或可被 `toFinderError` 映射的 `DOMException` / `Error`）。
 * - 响应 `signal` 取消信号，被中止时抛出 `FinderError("aborted")`。
 * - 无需在适配器内排序，排序统一由核心引擎负责。
 */
export interface FileSystemAdapter {
  /** 列出指定目录下的子项 */
  list(path: string, opts?: ListOptions): Promise<ListResult>;
  /** 获取单个路径的元数据 */
  stat?(path: string, opts?: RequestOptions): Promise<FileItem>;
  /** 创建目录 */
  createDirectory?(path: string, opts?: RequestOptions): Promise<FileItem>;
  /** 创建文件；若目标路径已存在，必须抛出 `exists` 错误 */
  createFile?(path: string, opts?: CreateFileOptions): Promise<FileItem>;
  /** 删除文件或目录（目录需支持递归删除） */
  delete?(path: string, opts?: RequestOptions): Promise<void>;
  /** 移动或重命名文件/目录；若目标路径已存在，必须抛出 `exists` 错误，禁止静默覆盖 */
  move?(from: string, to: string, opts?: RequestOptions): Promise<FileItem>;
  /** 复制文件或目录；若目标路径已存在，必须抛出 `exists` 错误，禁止静默覆盖 */
  copy?(from: string, to: string, opts?: RequestOptions): Promise<FileItem>;
  /** 读取文件内容为 Blob */
  readFile?(path: string, opts?: RequestOptions): Promise<Blob>;
  /** 写入文件内容（不存在则创建，已存在则覆盖） */
  writeFile?(path: string, data: Blob | string, opts?: RequestOptions): Promise<FileItem>;
  /** 获取文件的下载地址 */
  getDownloadUrl?(path: string, opts?: RequestOptions): Promise<string>;
  /** 搜索匹配关键字的文件或目录 */
  search?(query: string, opts?: SearchOptions): Promise<FileItem[]>;
  /** 监听文件系统变更，返回取消监听函数 */
  watch?(callback: (event: WatchEvent) => void): Unsubscribe;
  /** 释放适配器占用的资源（如事件监听、定时器、句柄等） */
  dispose?(): void;
}

/** 适配器能力名称 */
export type CapabilityName =
  | "stat"
  | "createFile"
  | "createDirectory"
  | "delete"
  | "move"
  | "copy"
  | "readFile"
  | "writeFile"
  | "download"
  | "search"
  | "watch";

/** 适配器能力集合（只读映射表） */
export type Capabilities = Readonly<Record<CapabilityName, boolean>>;

/** 挂载位置定义（例如“本地磁盘”、“云盘”或不同的虚拟空间） */
export interface Location {
  /** 位置唯一标识 */
  id: string;
  /** 位置显示名称 */
  name: string;
  /** 该位置绑定的文件系统适配器 */
  adapter: FileSystemAdapter;
  /** 选中该位置时默认打开的根路径，默认为 `"/"` */
  rootPath?: string;
  /** 位置描述信息 */
  description?: string;
  /** 位置图标标识 */
  icon?: string;
}

/** 支持排序的列标识 */
export type SortColumn = "name" | "size" | "modifiedAt" | "kind";
/** 排序方向：升序或降序 */
export type SortDirection = "ascending" | "descending";

/** 排序描述对象 */
export interface SortDescriptor {
  /** 排序依据的列 */
  column: SortColumn;
  /** 排序方向 */
  direction: SortDirection;
}
