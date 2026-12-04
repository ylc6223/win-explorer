import type { ThemePreset } from "@win-explorer/ui";
import { TEST_PROJECT_END, TEST_ROOT } from "./weTest";

interface Bounds {
  X: number;
  Y: number;
  Width: number;
  Height: number;
}

const screenshotUrls = import.meta.glob<string>(
  "../../../../../docs/measurements/explorer-24h2/screenshots/*.png",
  { eager: true, import: "default", query: "?url" }
);
const windowBounds = import.meta.glob<Bounds>(
  "../../../../../docs/measurements/explorer-24h2/uia/*.json",
  { eager: true, import: "Window" }
);
const imageBounds = import.meta.glob<Bounds & { FullScreen: boolean }>(
  "../../../../../docs/measurements/explorer-24h2/uia/*.json",
  { eager: true, import: "Image" }
);

export const REFERENCE_GROUPS = [
  { id: "light", label: "浅色 · 常规" },
  { id: "dark", label: "深色 · 常规" },
  { id: "compact", label: "浅色 · 紧凑" },
] as const;

const VIEW_STATES: Record<string, { title: string; path?: string; icons?: true }> = {
  "01-details": { title: "详细信息视图" },
  "02-details-select-hover": { title: "列表选中与悬停" },
  "03-details-inactive": { title: "失焦多选" },
  "04-large-icons": { title: "大图标视图", icons: true },
  "05-navpane-deep": { title: "深层导航窗格", path: TEST_PROJECT_END },
  "06-address-edit": { title: "地址栏编辑" },
  "07-breadcrumb-dropdown": { title: "面包屑下拉", path: TEST_PROJECT_END },
  "08-new-menu": { title: "新建菜单" },
  "09-context-menu": { title: "右键菜单与子菜单" },
  "10-rename": { title: "重命名" },
  "11-marquee": { title: "框选" },
  "12-tabs": { title: "多标签页", path: `${TEST_ROOT}/图片` },
  "13-narrow": { title: "窄窗口" },
  "14-details-pane": { title: "详细信息窗格" },
  "15-empty": { title: "空文件夹", path: `${TEST_ROOT}/空文件夹` },
};

export interface ReferenceScreenshot {
  filename: string;
  title: string;
  url: string;
  window: Bounds;
  image: Bounds & { FullScreen: boolean };
  theme: ThemePreset;
  density: "normal" | "compact";
  group: (typeof REFERENCE_GROUPS)[number]["id"];
  path: string;
  icons: boolean;
}

export const REFERENCES = Object.entries(screenshotUrls)
  .flatMap(([asset, url]): ReferenceScreenshot[] => {
    const metadata = asset.replace("/screenshots/", "/uia/").replace(/\.png$/, ".json");
    const window = windowBounds[metadata];
    const image = imageBounds[metadata];
    if (!window || !image) return [];

    const filename = asset.slice(asset.lastIndexOf("/") + 1);
    const group = filename.startsWith("dark-")
      ? "dark"
      : filename.startsWith("compact-")
        ? "compact"
        : "light";
    const state = VIEW_STATES[filename.replace(/^(dark|compact)-/, "").replace(/\.png$/, "")];
    return [
      {
        filename,
        title: state?.title ?? filename,
        url,
        window,
        image,
        theme: group === "dark" ? "win11-dark" : "win11-light",
        density: group === "compact" ? "compact" : "normal",
        group,
        path: state?.path ?? TEST_ROOT,
        icons: state?.icons ?? false,
      },
    ];
  })
  .sort((a, b) => a.filename.localeCompare(b.filename));
