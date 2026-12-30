import type { FileItem } from "@win-explorer/core";
import { MemoryAdapter } from "@win-explorer/core/memory";
import {
  type LubanDriveInfo,
  type LubanFileMeta,
  type LubanFileSystemAdapter,
  type LubanTagItem,
  createLubanAdapter,
} from "@win-explorer/luban-explorer";
import { createTagCatalog } from "../../data/tagCatalog";

const CAR_MODEL_THUMB = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="288" height="158" viewBox="0 0 288 158"><rect width="288" height="158" fill="#ffffff"/><polygon points="56,96 96,62 178,56 226,84 226,112 56,112" fill="#e5e7eb" stroke="#94a3b8" stroke-width="2"/><polygon points="104,64 170,60 198,84 96,84" fill="#3b82f6" opacity="0.28"/><polygon points="58,96 96,84 132,110 58,110" fill="#facc15" opacity="0.45"/><polygon points="132,84 198,84 224,96 224,110 132,110" fill="#7c3aed" opacity="0.35"/><circle cx="94" cy="112" r="14" fill="#64748b"/><circle cx="94" cy="112" r="6" fill="#e2e8f0"/><circle cx="192" cy="112" r="14" fill="#64748b"/><circle cx="192" cy="112" r="6" fill="#e2e8f0"/></svg>'
)}`;

const COMPARE_DRIVES: LubanDriveInfo[] = [
  {
    id: "public-w",
    label: "public (\\\\192.168.3.33) (W:)",
    rootPath: "/",
    usedBytes: (500.9 - 216.6) * 1024 ** 3,
    totalBytes: 500.9 * 1024 ** 3,
  },
  {
    id: "public-z",
    label: "public (\\\\192.168.0.12) (Z:)",
    rootPath: "/disk-z",
    usedBytes: (986.8 - 382.6) * 1024 ** 3,
    totalBytes: 986.8 * 1024 ** 3,
  },
];

const COMPARE_TAGS: LubanTagItem[] = [
  { id: "urgent", name: "紧急", color: "var(--luban-tag-urgent)", count: 1 },
  { id: "pending", name: "待处理", color: "var(--luban-tag-pending)", count: 3 },
  { id: "active", name: "进行中", color: "var(--luban-tag-active)", count: 2 },
  { id: "reference", name: "参考资料", color: "var(--luban-tag-reference)", count: 0 },
  { id: "archive", name: "归档", color: "var(--luban-tag-archive)", count: 0 },
];

/** 这些画板在 Figma 基准图中处于未选中禁用态（灰色渐变 WebApp Pro） */
const DISABLED_PRIMARY_SCREENS = new Set([
  "A04-preview-empty.png",
  "B01-large-icons.png",
  "B02-medium-icons.png",
  "B05-details.png",
  "C02-new-menu.png",
]);

function makeLocalTs(year: number, month: number, day: number, hour: number, minute: number) {
  return new Date(year, month - 1, day, hour, minute).getTime();
}

export interface LubanCompareFixture {
  adapter: LubanFileSystemAdapter;
  initialPath: string;
  primaryActionDisabled: boolean;
}

/**
 * 仅服务于 #/luban-compare 对比页的专用 Mock 数据：
 * 对齐 Figma 基准画板的磁盘、标签、路径与条目数量，避免噪声干扰 UI 像素还原度判断；
 * 不修改也不影响组件本体及 #/luban-explorer、#/luban-embed 演示数据。
 */
export function createLubanCompareFixture(screenFile: string): LubanCompareFixture {
  const tagManager = screenFile === "E02-tag-manager.png" || screenFile === "E02-A-tag-color.png";
  const isLdbScreen =
    tagManager ||
    screenFile === "A04-preview-empty.png" ||
    screenFile === "A05-preview-detail.png" ||
    screenFile === "A07-rename.png";
  const modelFileName = isLdbScreen ? "汽车模型.ldb" : "汽车模型.jpg";
  const includeHiddenFolder = tagManager || screenFile === "A05-preview-detail.png";
  const pdfCount =
    screenFile === "B03-small-icons.png"
      ? 6
      : screenFile === "B04-list.png"
        ? 25
        : screenFile === "B05-details.png"
          ? 3
          : 0;

  const targetDir: Record<string, string | Record<string, string>> = {
    install: { "setup.exe": "bin" },
    "LUBAN-Report": { "report.pdf": "pdf" },
    "LUBAN-Trans": { "trans.log": "log" },
    "Program Files": { "readme.txt": "txt" },
    [modelFileName]: "car-model-binary",
  };

  if (includeHiddenFolder) {
    targetDir.appdoat = { "cache.dat": "cache" };
  }

  for (let i = 1; i <= pdfCount; i++) {
    const suffix = i === 1 ? "" : ` (${i})`;
    targetDir[`C仿真平台基座产品宣传手册修订版${suffix}.PDF`] = "pdf";
  }

  const baseAdapter = new MemoryAdapter({
    seed: {
      User: {
        huangfusen: targetDir,
      },
      "disk-z": {
        "archive.zip": "zip",
      },
    },
  });

  const basePath = "/User/huangfusen";
  const metaMap: Record<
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
    [`${basePath}/install`]: {
      size: 9.1 * 1024 ** 3,
      modifiedAt: makeLocalTs(2026, 12, 18, 14, 9),
      createdAt: makeLocalTs(2026, 12, 10, 9, 0),
    },
    [`${basePath}/LUBAN-Report`]: {
      size: 0,
      modifiedAt: makeLocalTs(2026, 12, 16, 15, 19),
      createdAt: makeLocalTs(2026, 12, 8, 10, 0),
    },
    [`${basePath}/LUBAN-Trans`]: {
      size: 136.8 * 1024 ** 3,
      modifiedAt: makeLocalTs(2026, 12, 15, 14, 56),
      createdAt: makeLocalTs(2026, 12, 5, 11, 20),
    },
    [`${basePath}/Program Files`]: {
      size: 388.2 * 1024 ** 2,
      modifiedAt: makeLocalTs(2026, 12, 15, 13, 33),
      createdAt: makeLocalTs(2026, 12, 1, 8, 30),
    },
    [`${basePath}/appdoat`]: {
      modifiedAt: makeLocalTs(2026, 12, 12, 9, 0),
      meta: { hidden: true },
    },
    [`${basePath}/${modelFileName}`]: {
      size: screenFile === "B05-details.png" ? Math.round(532.1 * 1024) : 2_368_123,
      modifiedAt:
        screenFile === "B05-details.png"
          ? makeLocalTs(2026, 12, 15, 13, 13)
          : makeLocalTs(2026, 12, 18, 9, 24),
      createdAt: makeLocalTs(2026, 12, 16, 9, 24),
      mimeType: "image/jpeg",
      thumbnailUrl: CAR_MODEL_THUMB,
      meta: {
        resolution: "512 × 2880",
        tagIds: ["urgent"],
      },
    },
  };

  for (let i = 1; i <= pdfCount; i++) {
    const suffix = i === 1 ? "" : ` (${i})`;
    metaMap[`${basePath}/C仿真平台基座产品宣传手册修订版${suffix}.PDF`] = {
      size: 36 * 1024 ** 2,
      modifiedAt: makeLocalTs(2026, 12, Math.max(1, 14 - (i % 3)), 21 - (i % 10), 18 + (i % 30)),
      createdAt: makeLocalTs(2026, 12, 1, 9, 0),
      mimeType: "application/pdf",
      meta: { tagIds: ["pending"] },
    };
  }

  const enrich = (item: FileItem): FileItem => {
    const extra = metaMap[item.path];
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
  };

  const rawList = baseAdapter.list.bind(baseAdapter);
  baseAdapter.list = async (path, opts) => {
    const result = await rawList(path, opts);
    return { ...result, items: result.items.map(enrich) };
  };

  const rawStat = baseAdapter.stat.bind(baseAdapter);
  baseAdapter.stat = async (path, opts) => enrich(await rawStat(path, opts));

  const adapter = createLubanAdapter(baseAdapter, {
    drives: {
      list: async () => COMPARE_DRIVES,
    },
    tags: tagManager
      ? createTagCatalog(COMPARE_TAGS)
      : {
          list: async () => COMPARE_TAGS,
        },
  });

  return {
    adapter,
    initialPath: basePath,
    primaryActionDisabled: DISABLED_PRIMARY_SCREENS.has(screenFile),
  };
}
