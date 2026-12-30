import type { FileItem } from "@win-explorer/core";
import { MemoryAdapter } from "@win-explorer/core/memory";
import type {
  LubanDriveInfo,
  LubanFileMeta,
  LubanFileSystemAdapter,
  LubanTagItem,
} from "@win-explorer/luban-explorer";

function svgThumb(bg: string, accent: string, label: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200"><rect width="320" height="200" rx="12" fill="${bg}"/><circle cx="88" cy="74" r="28" fill="${accent}" opacity="0.22"/><path d="M40 154 L128 84 L198 134 L242 102 L286 154 Z" fill="${accent}" opacity="0.35"/><text x="160" y="182" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" fill="${accent}">${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const DEMO_META_MAP: Record<
  string,
  {
    size?: number;
    modifiedAt?: number;
    createdAt?: number;
    mimeType?: string;
    thumbnailUrl?: string;
    meta?: LubanFileMeta;
  }
> = {
  "/项目文档": {
    modifiedAt: Date.UTC(2026, 11, 20, 9, 15),
    createdAt: Date.UTC(2026, 9, 2, 8, 0),
    meta: { tagIds: ["active"] },
  },
  "/三维模型": {
    modifiedAt: Date.UTC(2026, 11, 22, 14, 30),
    createdAt: Date.UTC(2026, 10, 5, 11, 20),
    meta: { tagIds: ["urgent", "active"] },
  },
  "/disk-z": {
    modifiedAt: Date.UTC(2026, 11, 18, 16, 45),
    createdAt: Date.UTC(2026, 8, 1, 10, 0),
  },
  "/主场景渲染图.png": {
    size: 2480 * 1024,
    modifiedAt: Date.UTC(2026, 11, 24, 15, 20),
    createdAt: Date.UTC(2026, 11, 10, 9, 0),
    mimeType: "image/png",
    thumbnailUrl: svgThumb("#eef4ff", "#1058ee", "主场景渲染图"),
    meta: {
      tagIds: ["urgent"],
      resolution: "2560 × 1440",
      previewDetails: [
        { label: "色彩空间", value: "sRGB" },
        { label: "项目阶段", value: "评审定稿" },
      ],
    },
  },
  "/厂区总平面图.png": {
    size: 1620 * 1024,
    modifiedAt: Date.UTC(2026, 11, 21, 11, 10),
    createdAt: Date.UTC(2026, 10, 15, 13, 30),
    mimeType: "image/png",
    thumbnailUrl: svgThumb("#f0fdf4", "#0b962b", "厂区总平面图"),
    meta: {
      tagIds: ["reference"],
      resolution: "1920 × 1080",
      previewDetails: [{ label: "图幅比例", value: "1 : 500" }],
    },
  },
  "/进度周报.docx": {
    size: 384 * 1024,
    modifiedAt: Date.UTC(2026, 11, 23, 18, 5),
    createdAt: Date.UTC(2026, 11, 23, 17, 0),
    meta: { tagIds: ["pending"] },
  },
  "/BIM 审查清单.xlsx": {
    size: 128 * 1024,
    modifiedAt: Date.UTC(2026, 11, 19, 10, 40),
    createdAt: Date.UTC(2026, 11, 1, 9, 30),
    meta: { tagIds: ["archive"] },
  },
  "/.sync-cache": {
    size: 48 * 1024,
    modifiedAt: Date.UTC(2026, 11, 24, 16, 0),
    meta: { hidden: true },
  },
  "/项目文档/技术规范.pdf": {
    size: 5120 * 1024,
    modifiedAt: Date.UTC(2026, 11, 15, 12, 0),
    meta: { tagIds: ["reference"] },
  },
  "/项目文档/会议纪要.md": {
    size: 18 * 1024,
    modifiedAt: Date.UTC(2026, 11, 22, 17, 30),
    meta: { tagIds: ["pending"] },
  },
  "/三维模型/主楼结构.glb": {
    size: 18400 * 1024,
    modifiedAt: Date.UTC(2026, 11, 24, 13, 15),
    thumbnailUrl: svgThumb("#f5f3ff", "#532be2", "主楼结构 3D"),
    meta: {
      tagIds: ["urgent", "active"],
      resolution: "512 × 2880",
      previewDetails: [
        { label: "三角面数", value: "1,284,000" },
        { label: "模型版本", value: "v2.4" },
      ],
    },
  },
  "/disk-z/历史归档.zip": {
    size: 42000 * 1024,
    modifiedAt: Date.UTC(2026, 10, 28, 19, 0),
    meta: { tagIds: ["archive"] },
  },
};

function enrichItem(item: FileItem): FileItem {
  const extra = DEMO_META_MAP[item.path];
  if (!extra) return item;
  return {
    ...item,
    size: extra.size ?? item.size,
    modifiedAt: extra.modifiedAt ?? item.modifiedAt,
    createdAt: extra.createdAt ?? item.createdAt,
    mimeType: extra.mimeType ?? item.mimeType,
    thumbnailUrl: extra.thumbnailUrl ?? item.thumbnailUrl,
    meta: extra.meta ? ({ ...extra.meta } as Record<string, unknown>) : item.meta,
  };
}

const DEMO_DRIVES: LubanDriveInfo[] = [
  {
    id: "public",
    label: "public",
    rootPath: "/",
    usedBytes: 128 * 1024 ** 3,
    totalBytes: 512 * 1024 ** 3,
    subtitle: "共享工作空间",
  },
  {
    id: "disk-z",
    label: "项目盘 Z",
    rootPath: "/disk-z",
    usedBytes: 640 * 1024 ** 3,
    totalBytes: 1024 * 1024 ** 3,
    subtitle: "\\\\nas\\project-z",
  },
];

const DEMO_TAGS: LubanTagItem[] = [
  { id: "urgent", name: "紧急", color: "var(--luban-tag-urgent)", count: 2 },
  { id: "pending", name: "待处理", color: "var(--luban-tag-pending)", count: 2 },
  { id: "active", name: "进行中", color: "var(--luban-tag-active)", count: 2 },
  { id: "reference", name: "参考资料", color: "var(--luban-tag-reference)", count: 2 },
  { id: "archive", name: "归档", color: "var(--luban-tag-archive)", count: 2 },
];

const DEMO_SEED = {
  项目文档: {
    "技术规范.pdf": "pdf",
    "会议纪要.md": "# 会议纪要",
  },
  三维模型: {
    "主楼结构.glb": "glb",
  },
  "disk-z": {
    "历史归档.zip": "zip",
    "备份说明.txt": "backup notes",
  },
  "主场景渲染图.png": "png",
  "厂区总平面图.png": "png",
  "进度周报.docx": "docx",
  "BIM 审查清单.xlsx": "xlsx",
  ".sync-cache": "cache",
};

const mainFs = new MemoryAdapter({ seed: DEMO_SEED });
const embedFs = new MemoryAdapter({ seed: DEMO_SEED });
const leftFs = new MemoryAdapter({ seed: DEMO_SEED });
const rightFs = new MemoryAdapter({ seed: DEMO_SEED });

/** 独立窗口演示页专用适配器 */
export const lubanDemoAdapter: LubanFileSystemAdapter = {
  list: async (path, opts) => {
    const res = await mainFs.list(path, opts);
    return { ...res, items: res.items.map(enrichItem) };
  },
  stat: async (path, opts) => enrichItem(await mainFs.stat(path, opts)),
  createDirectory: (path, opts) => mainFs.createDirectory(path, opts),
  createFile: (path, opts) => mainFs.createFile(path, opts),
  delete: (path, opts) => mainFs.delete(path, opts),
  move: (from, to, opts) => mainFs.move(from, to, opts),
  copy: (from, to, opts) => mainFs.copy(from, to, opts),
  search: (query, opts) => mainFs.search(query, opts),
  drives: { list: async () => DEMO_DRIVES },
  tags: { list: async () => DEMO_TAGS },
};

/** 网页内嵌演示页专用适配器 */
export const lubanEmbedDemoAdapter: LubanFileSystemAdapter = {
  list: async (path, opts) => {
    const res = await embedFs.list(path, opts);
    return { ...res, items: res.items.map(enrichItem) };
  },
  stat: async (path, opts) => enrichItem(await embedFs.stat(path, opts)),
  createDirectory: (path, opts) => embedFs.createDirectory(path, opts),
  createFile: (path, opts) => embedFs.createFile(path, opts),
  delete: (path, opts) => embedFs.delete(path, opts),
  move: (from, to, opts) => embedFs.move(from, to, opts),
  copy: (from, to, opts) => embedFs.copy(from, to, opts),
  search: (query, opts) => embedFs.search(query, opts),
  drives: { list: async () => DEMO_DRIVES },
  tags: { list: async () => DEMO_TAGS },
};

/** 双实例演示页（左侧）专用适配器 */
export const lubanLeftDemoAdapter: LubanFileSystemAdapter = {
  list: async (path, opts) => {
    const res = await leftFs.list(path, opts);
    return { ...res, items: res.items.map(enrichItem) };
  },
  stat: async (path, opts) => enrichItem(await leftFs.stat(path, opts)),
  createDirectory: (path, opts) => leftFs.createDirectory(path, opts),
  createFile: (path, opts) => leftFs.createFile(path, opts),
  delete: (path, opts) => leftFs.delete(path, opts),
  move: (from, to, opts) => leftFs.move(from, to, opts),
  copy: (from, to, opts) => leftFs.copy(from, to, opts),
  search: (query, opts) => leftFs.search(query, opts),
  drives: { list: async () => DEMO_DRIVES },
  tags: { list: async () => DEMO_TAGS },
};

/** 双实例演示页（右侧）专用适配器 */
export const lubanRightDemoAdapter: LubanFileSystemAdapter = {
  list: async (path, opts) => {
    const res = await rightFs.list(path, opts);
    return { ...res, items: res.items.map(enrichItem) };
  },
  stat: async (path, opts) => enrichItem(await rightFs.stat(path, opts)),
  createDirectory: (path, opts) => rightFs.createDirectory(path, opts),
  createFile: (path, opts) => rightFs.createFile(path, opts),
  delete: (path, opts) => rightFs.delete(path, opts),
  move: (from, to, opts) => rightFs.move(from, to, opts),
  copy: (from, to, opts) => rightFs.copy(from, to, opts),
  search: (query, opts) => rightFs.search(query, opts),
  drives: { list: async () => DEMO_DRIVES },
  tags: { list: async () => DEMO_TAGS },
};
