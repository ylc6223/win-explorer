import type { MaterialPreset, ThemePreset } from "@win-explorer/ui";
import type { ComponentType } from "react";
import { ComparePage } from "./pages/ComparePage";
import { CoreLabPage } from "./pages/CoreLabPage";
import { ExplorerPage } from "./pages/ExplorerPage";
import { IconsPage } from "./pages/IconsPage";
import { LubanComparePage } from "./pages/LubanComparePage";
import { LubanEmbedPage } from "./pages/LubanEmbedPage";
import { LubanExplorerPage } from "./pages/LubanExplorerPage";
import { LubanMultiInstancePage } from "./pages/LubanMultiInstancePage";
import { MeasurePage } from "./pages/MeasurePage";
import { TokensPage } from "./pages/TokensPage";

export type DemoGroup = "win11" | "luban" | "shared";

export type DemoKind = "demo" | "visual" | "legacy";

export interface DemoGroupMeta {
  /** 分组标识 */
  id: DemoGroup;
  /** 分组完整名称（用于 Tab 标题） */
  label: string;
  /** 分组短徽标文案（用于面包屑与卡片） */
  badge: string;
  /** 分组说明 */
  description: string;
  /** 是否适用顶栏的 Win11 浅深色主题与材质开关 */
  supportsWin11Appearance: boolean;
}

export const DEMO_GROUPS: readonly DemoGroupMeta[] = [
  {
    id: "win11",
    label: "Windows 11 主题",
    badge: "Win11",
    description: "高保真 Windows 11 风格文件管理器与基准视觉对照",
    supportsWin11Appearance: true,
  },
  {
    id: "luban",
    label: "LUBAN 主题",
    badge: "LUBAN",
    description: "自有 LUBAN 风格文件管理器（独立窗口、网页内嵌、双实例与 Figma 视觉对比）",
    supportsWin11Appearance: false,
  },
  {
    id: "shared",
    label: "基础资产",
    badge: "基础资产",
    description: "Win11 UI Kit 主题令牌与本地离线矢量文件图标总览",
    supportsWin11Appearance: true,
  },
];

export const DEMO_KIND_LABELS: Record<DemoKind, string> = {
  demo: "功能演示",
  visual: "视觉验收",
  legacy: "旧版备份",
};

export interface DemoPageProps {
  theme: ThemePreset;
  material: MaterialPreset;
  onThemeChange: (theme: ThemePreset) => void;
}

export interface DemoRoute {
  /** 路由路径，例如 "/explorer" */
  path: string;
  /** 示例标题 */
  title: string;
  /** 简短描述 */
  description: string;
  /** 所属主题分组 */
  group: DemoGroup;
  /** 示例用途类型 */
  kind: DemoKind;
  /** 覆盖分组默认设置，决定是否显示顶栏 Win11 主题/材质开关 */
  supportsWin11Appearance?: boolean;
  /** 对应的示例页面组件 */
  component: ComponentType<DemoPageProps>;
}

/**
 * Playground 示例注册表：
 * 后续新增示例页面只需在此追加一项，首页导航卡片与 Hash 路由会自动同步。
 */
export const DEMO_ROUTES: DemoRoute[] = [
  {
    path: "/explorer",
    title: "FileExplorer",
    description: "使用内置演示数据的文件管理器。",
    group: "win11",
    kind: "demo",
    component: ExplorerPage,
  },
  {
    path: "/luban-explorer",
    title: "LubanFileExplorer（独立窗口）",
    description: "LUBAN 版独立窗口模式，包含磁盘与标签侧栏、五种视图、右侧预览面板与完整文件操作。",
    group: "luban",
    kind: "demo",
    component: LubanExplorerPage,
  },
  {
    path: "/luban-embed",
    title: "LubanFileExplorer（网页内嵌）",
    description: "模拟“调度系统——文件管理”内嵌框架效果，隐藏标题栏且默认收起侧边栏。",
    group: "luban",
    kind: "demo",
    component: LubanEmbedPage,
  },
  {
    path: "/luban-compare",
    title: "LubanFileExplorer（Figma 视觉对比）",
    description: "对照 Figma 1× 基准截图进行左右分栏或叠图对比，支持自动化视觉体检。",
    group: "luban",
    kind: "visual",
    component: LubanComparePage,
  },
  {
    path: "/luban-multi-instance",
    title: "LubanFileExplorer（双实例隔离）",
    description: "同页并排运行两个独立实例，验证选中项、视图模式、侧栏与快捷键互不影响。",
    group: "luban",
    kind: "demo",
    component: LubanMultiInstancePage,
  },
  {
    path: "/core-lab",
    supportsWin11Appearance: false,
    title: "Core 实验室",
    description: "逐步复现文件操作，比较真实内存数据与缓存。",
    group: "shared",
    kind: "demo",
    component: CoreLabPage,
  },
  {
    path: "/tokens",
    title: "主题令牌",
    description: "浅色/深色主题的颜色、描边与圆角令牌。",
    group: "shared",
    kind: "demo",
    component: TokensPage,
  },
  {
    path: "/icons",
    title: "文件图标",
    description: "全部文件与文件夹图标及其类型映射。",
    group: "shared",
    kind: "demo",
    component: IconsPage,
  },
  {
    path: "/compare",
    title: "真组件对比",
    description: "用真实 FileExplorer 与 Windows 11 基准截图左右分栏或叠图对照。",
    group: "win11",
    kind: "visual",
    component: ComparePage,
  },
  {
    path: "/measure",
    title: "叠图对比（旧版备份）",
    description: "保留假列表用于对照的旧版叠图页。",
    group: "win11",
    kind: "legacy",
    component: MeasurePage,
  },
];

const DEMO_GROUP_MAP = new Map<DemoGroup, DemoGroupMeta>(
  DEMO_GROUPS.map((group) => [group.id, group])
);

export function getDemoGroupMeta(group: DemoGroup): DemoGroupMeta {
  const meta = DEMO_GROUP_MAP.get(group);
  if (!meta) {
    throw new Error(`未找到示例分组元数据：${group}`);
  }
  return meta;
}

export function routeSupportsWin11Appearance(route?: DemoRoute): boolean {
  if (!route) return true;
  return route.supportsWin11Appearance ?? getDemoGroupMeta(route.group).supportsWin11Appearance;
}

export function readHashPath(): string {
  const raw = window.location.hash.replace(/^#/, "").split("?")[0] ?? "";
  if (!raw || raw === "/") return "/";
  return raw.startsWith("/") ? raw : `/${raw}`;
}

export function navigateTo(path: string): void {
  const normalized = path === "/" ? "#/" : `#${path.startsWith("/") ? path : `/${path}`}`;
  if (window.location.hash !== normalized) {
    window.location.hash = normalized;
  }
}
