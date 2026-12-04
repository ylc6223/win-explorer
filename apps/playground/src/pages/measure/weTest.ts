import {
  type FileItem,
  type FileSystemAdapter,
  FinderError,
  basename,
  dirname,
  joinPath,
  splitExtension,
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
  ["安装包.zip", 15 * mb, "application/zip", "压缩(zipped)文件夹"],
  [
    "汇报.pptx",
    mb,
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "PPTX 文件",
  ],
  ["会议录音.mp3", 4 * mb, "audio/mpeg", "MP3 文件"],
  ["截图.png", 300 * kb, "image/png", "PNG 文件"],
  ["说明.txt", 2 * kb, "text/plain", "文本文档"],
  [
    "需求说明.docx",
    20 * kb,
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "DOCX 文件",
  ],
  ["演示视频.mp4", 30 * mb, "video/mp4", "MP4 文件"],
  [
    "预算表.xlsx",
    48 * kb,
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "XLSX 文件",
  ],
  ["照片.jpg", 2 * mb, "image/jpeg", "JPG 文件"],
  [
    "这是一个非常非常长的文件名用于测试换行与截断效果.pdf",
    512 * kb,
    "application/pdf",
    "Chrome PDF Document",
  ],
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
    ([name, size, mimeType, typeLabel]): FileItem => ({
      path: joinPath(TEST_ROOT, name),
      name,
      kind: "file",
      extension: splitExtension(name).ext.slice(1),
      size,
      mimeType,
      meta: { typeLabel },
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

/** 只提供对比所需的文件元数据。无需分配与样本文件等大的内容。 */
export const weTestAdapter: FileSystemAdapter = {
  async list(path, opts) {
    if (getEntry(path, opts?.signal).kind !== "directory") {
      throw new FinderError("not_found", "此路径不是文件夹。", { path });
    }
    return { items: entries.filter((item) => item.path !== path && dirname(item.path) === path) };
  },
  async stat(path, opts) {
    return getEntry(path, opts?.signal);
  },
};
