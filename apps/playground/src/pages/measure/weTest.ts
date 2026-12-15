import {
  type FileItem,
  type FileSystemAdapter,
  FinderError,
  basename,
  dirname,
  joinPath,
  throwIfAborted,
} from "@win-explorer/core";

export const TEST_ROOT = "/WE-Test";
export const TEST_PROJECT_END = `${TEST_ROOT}/项目资料/2026/设计稿/终版`;

const timestamp = Date.UTC(2026, 11, 3, 2, 43);
const dates = { createdAt: timestamp, modifiedAt: timestamp };
const kb = 1024;
const mb = kb * kb;

// 顺序沿用 01-details 的可见行，尺寸沿用 README.md 的二进制单位。
const fixtureFiles = [
  ["安装包.zip", 15 * mb, "application/zip"],
  ["汇报.pptx", mb, "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  ["会议录音.mp3", 4 * mb, "audio/mpeg"],
  ["截图.png", 300 * kb, "image/png"],
  ["说明.txt", 2 * kb, "text/plain"],
  [
    "需求说明.docx",
    20 * kb,
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  ["演示视频.mp4", 30 * mb, "video/mp4"],
  ["预算表.xlsx", 48 * kb, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  ["照片.jpg", 2 * mb, "image/jpeg"],
  ["这是一个非常非常长的文件名用于测试换行与截断效果.pdf", 512 * kb, "application/pdf"],
] as const;

const directoryPaths = [
  "/",
  TEST_ROOT,
  `${TEST_ROOT}/空文件夹`,
  `${TEST_ROOT}/图片`,
  `${TEST_ROOT}/文档`,
  `${TEST_ROOT}/项目资料`,
  `${TEST_ROOT}/项目资料/2026`,
  `${TEST_ROOT}/项目资料/2026/设计稿`,
  TEST_PROJECT_END,
];

const entries: FileItem[] = [
  ...directoryPaths.map(
    (path): FileItem => ({
      path,
      name: basename(path),
      kind: "directory",
      hasChildren: directoryPaths.some((child) => child !== path && dirname(child) === path),
      ...dates,
    })
  ),
  ...fixtureFiles.map(
    ([name, size, mimeType]): FileItem => ({
      path: joinPath(TEST_ROOT, name),
      name,
      kind: "file",
      size,
      mimeType,
      ...dates,
    })
  ),
];

const entriesByPath = new Map(entries.map((item) => [item.path, item]));

function getEntry(path: string, signal?: AbortSignal): FileItem {
  throwIfAborted(signal, path);
  const item = entriesByPath.get(path);
  if (!item) throw new FinderError("not_found", "WE-Test 中没有此路径。", { path });
  return item;
}

/** 提供对比所需的文件元数据，并支持轻量内存写操作以演示 M3 新建/改名/右键菜单等交互。 */
export const weTestAdapter: FileSystemAdapter = {
  async list(path, opts) {
    if (getEntry(path, opts?.signal).kind !== "directory") {
      throw new FinderError("not_found", "此路径不是文件夹。", { path });
    }
    return {
      items: [...entriesByPath.values()].filter(
        (item) => item.path !== path && dirname(item.path) === path
      ),
    };
  },
  async stat(path, opts) {
    return getEntry(path, opts?.signal);
  },
  async createDirectory(path, opts) {
    throwIfAborted(opts?.signal, path);
    if (entriesByPath.has(path)) {
      throw new FinderError("exists", "同名文件夹已存在。", { path });
    }
    const item: FileItem = {
      path,
      name: basename(path),
      kind: "directory",
      hasChildren: false,
      ...dates,
    };
    entriesByPath.set(path, item);
    return item;
  },
  async createFile(path, opts) {
    throwIfAborted(opts?.signal, path);
    if (entriesByPath.has(path)) {
      throw new FinderError("exists", "同名文件已存在。", { path });
    }
    const item: FileItem = {
      path,
      name: basename(path),
      kind: "file",
      size: 0,
      ...dates,
    };
    entriesByPath.set(path, item);
    return item;
  },
  async move(from, to, opts) {
    throwIfAborted(opts?.signal, from);
    const existing = getEntry(from, opts?.signal);
    if (entriesByPath.has(to)) {
      throw new FinderError("exists", "目标路径已存在。", { path: to });
    }
    const moved: FileItem = { ...existing, path: to, name: basename(to) };
    entriesByPath.delete(from);
    entriesByPath.set(to, moved);
    return moved;
  },
  async copy(from, to, opts) {
    throwIfAborted(opts?.signal, from);
    const existing = getEntry(from, opts?.signal);
    if (entriesByPath.has(to)) {
      throw new FinderError("exists", "目标路径已存在。", { path: to });
    }
    const copied: FileItem = { ...existing, path: to, name: basename(to) };
    entriesByPath.set(to, copied);
    return copied;
  },
  async delete(path, opts) {
    throwIfAborted(opts?.signal, path);
    getEntry(path, opts?.signal);
    entriesByPath.delete(path);
  },
  async search(query, opts) {
    throwIfAborted(opts?.signal, opts?.path);
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    const scope = opts?.path ?? "/";
    const prefix = scope === "/" ? "/" : `${scope}/`;
    return [...entriesByPath.values()].filter((item) => {
      if (item.path === scope) return false;
      const inScope = scope === "/" ? item.path.startsWith("/") : item.path.startsWith(prefix);
      return inScope && item.name.toLowerCase().includes(needle);
    });
  },
};
