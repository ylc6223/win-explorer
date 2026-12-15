# FileSystemAdapter 与核心数据协议（ADAPTER-SPEC）

本文档与 `@win-explorer/core` 实际导出的类型保持 100% 一致。所有数据源（内存 Mock、后端 REST API、S3/OSS 对象存储）都只需实现统一的 `FileSystemAdapter` 接口，即可接入 Zustand 核心引擎（`createFinderStore`）与 `<FileExplorer />`，UI 层与具体后端完全解耦。

> 核心状态机与内存文件系统参考并精简自 `@marimo-team/react-finder`（Apache-2.0）。Win Explorer 独立维护 Core，仅依赖 `zustand`。各项能力的来源和维护范围见 [Core 上游实现与本地扩展对照表](CORE-UPSTREAM-DIFF.md)。

---

## 一、核心数据模型：`FileItem`

```ts
export interface FilePermissions {
  canRead: boolean;
  canWrite: boolean;
  canDelete: boolean;
  canRename: boolean;
}

export interface FileItem {
  /** 规范化绝对路径，以 "/" 开头（根目录为 "/"），作为全库唯一标识 */
  path: string;
  /** 文件或文件夹名称，例如 "2026年度产品规划.pdf" */
  name: string;
  /** 类型：文件或目录 */
  kind: "file" | "directory";
  /** 文件大小（字节），目录可选 */
  size?: number;
  /** 最后修改时间（毫秒时间戳） */
  modifiedAt?: number;
  /** 创建时间（毫秒时间戳） */
  createdAt?: number;
  /** MIME 类型，例如 "application/pdf"、"image/png" */
  mimeType?: string;
  /** 缩略图地址（通常由后端生成返回） */
  thumbnailUrl?: string;
  /** 权限信息（缺省时视为全部允许） */
  permissions?: Partial<FilePermissions>;
  /** 目录是否包含子项（用于目录树决定是否显示展开箭头） */
  hasChildren?: boolean;
  /** ETag / 版本号（用于缓存校验与冲突检测） */
  etag?: string;
  /** 业务扩展字段（后端 ID、自定义元数据等） */
  meta?: Record<string, unknown>;
}
```

---

文件管理器根据文件名的最后一个后缀显示类型，并用同一个类型名称排序。例如，`.jpg` 和 `.jpeg` 都显示为“JPEG 图像”。更新适配器时可删去原先的 `extension` 和 `meta.typeLabel`。

## 二、统一适配器接口与能力探测：`FileSystemAdapter`

适配器**只有 `list` 是必选方法**，其余均为可选方法。核心引擎通过 `getCapabilities(adapter)` 自动探测实现了哪些方法，UI 据此自动启用或禁用对应按钮（如只读适配器不实现 `delete` / `move`，对应命令自动禁用）：

```ts
export interface RequestOptions {
  signal?: AbortSignal;
}

export interface ListOptions extends RequestOptions {
  cursor?: string;
}

export interface ListResult {
  items: FileItem[];
  /** 下一页游标；无更多数据时省略 */
  cursor?: string;
}

export interface FileSystemAdapter {
  list(path: string, opts?: ListOptions): Promise<ListResult>;
  stat?(path: string, opts?: RequestOptions): Promise<FileItem>;
  createDirectory?(path: string, opts?: RequestOptions): Promise<FileItem>;
  createFile?(path: string, opts?: { content?: Blob | string; signal?: AbortSignal }): Promise<FileItem>;
  delete?(path: string, opts?: RequestOptions): Promise<void>;
  /** 移动或重命名文件/目录；若目标路径已存在，必须抛出 `exists` 错误，禁止静默覆盖 */
  move?(from: string, to: string, opts?: RequestOptions): Promise<FileItem>;
  /** 复制文件或目录；若目标路径已存在，必须抛出 `exists` 错误，禁止静默覆盖 */
  copy?(from: string, to: string, opts?: RequestOptions): Promise<FileItem>;
  readFile?(path: string, opts?: RequestOptions): Promise<Blob>;
  writeFile?(path: string, data: Blob | string, opts?: RequestOptions): Promise<FileItem>;
  getDownloadUrl?(path: string, opts?: RequestOptions): Promise<string>;
  search?(query: string, opts?: { path?: string; signal?: AbortSignal }): Promise<FileItem[]>;
  watch?(callback: (event: { type: "changed"; path: string }) => void): () => void;
  /** 释放适配器占用的外部资源（如 WebSocket / 定时器）；纯 core 的 store.destroy() 默认会调用它，传入 disposeAdapter: false（如 <FileExplorer /> 内置策略）时由宿主自行释放 */
  dispose?(): void;
}
```

---

## 三、统一错误分类：`FinderError`

适配器内部捕获网络或后端异常后，统一抛出 `FinderError`（或使用 `toFinderError` 归一化）：

```ts
export type FinderErrorCode =
  | "not_found"    // 文件或目录不存在
  | "exists"       // 同名文件/目录已存在
  | "permission"   // 无权限操作
  | "unsupported"  // 当前适配器不支持该能力
  | "aborted"      // 请求被取消（如快速切换目录）
  | "unknown";
```

---

## 四、后续接入真实后端的做法（`RestAdapter` 示例）

Zustand 核心 Store 内部只依赖 `adapter` 协议，不关心数据来自内存还是远端接口。接入真实后端时，只需写一个 `RestAdapter` 实现 `FileSystemAdapter`，交给 `createFinderStore({ adapter })` 或 `<FileExplorer adapter={adapter} />` 即可：

```ts
const restAdapter: FileSystemAdapter = {
  async list(path, { cursor, signal } = {}) {
    const params = new URLSearchParams({ path });
    if (cursor) params.set("cursor", cursor);
    const res = await fetch(`/api/fs/list?${params}`, { signal });
    if (!res.ok) throw new FinderError("unknown", `HTTP ${res.status}`, { path });
    return res.json(); // 返回 { items: FileItem[], cursor?: string }
  },
  async createDirectory(path, { signal } = {}) {
    const res = await fetch("/api/fs/mkdir", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path }),
      signal,
    });
    return res.json();
  },
  // 按需补齐 move / copy / delete / search ...
};
```

重命名或移动文件时，Store 调用适配器并更新操作所属挂载位置的缓存。如果用户仍在该位置，选区和焦点会随文件路径更新。如果用户已经从 A 盘切到 B 盘，A 盘的改名完成后，B 盘保留自己的选区、焦点和编辑状态。

当批量移动或复制遇到同名目标且采用 `replace` 策略时，Store 不会先删旧文件再写入，而是先把旧目标改名备份到同目录，再执行写入：写入成功后再删除备份；写入失败时自动将备份改回原名（若回滚也失败，错误信息会携带备份路径，保证原文件内容可找回）。同一批次内若出现多个源路径指向同一个目标文件名，仅首项生效，后续同名项会直接返回 `exists` 错误，不会覆盖或误删本批刚写入的条目。因此自定义适配器必须保证 `move` / `copy` 遇到已存在目标时抛出 `exists` 错误，不可静默覆盖。

---

## 五、V1 内置适配器

`@win-explorer/core` 已内置并经过完整单测验证：
- `VirtualFS` / `MemoryAdapter`（从 `@win-explorer/core/memory` 子路径按需导入）：完整实现所有可选方法，支持 `seed`（由消费方按需传入初始化目录树）、`latency`（模拟延迟）、`failRate`（模拟随机报错）、`pageSize`（游标分页）、`persist`（`localStorage` / `sessionStorage` 持久化）。
- `readOnlyAdapter(adapter)`（从 `@win-explorer/core` 主入口导出）：将任意适配器包装为只读版本。
