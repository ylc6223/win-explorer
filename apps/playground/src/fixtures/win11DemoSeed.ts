import { MemoryAdapter, type MemoryAdapterOptions, type SeedTree } from "@win-explorer/core/memory";

const DEMO_FILE_TEMPLATES: ReadonlyArray<{ prefix: string; ext: string; sizeMultiplier: number }> =
  [
    { prefix: "季度复盘报告", ext: "docx", sizeMultiplier: 24 },
    { prefix: "接口设计评审", ext: "md", sizeMultiplier: 8 },
    { prefix: "财务预算明细", ext: "xlsx", sizeMultiplier: 42 },
    { prefix: "产品路演演示", ext: "pptx", sizeMultiplier: 96 },
    { prefix: "视觉对齐规范", ext: "pdf", sizeMultiplier: 64 },
    { prefix: "桌面壁纸原图", ext: "png", sizeMultiplier: 128 },
    { prefix: "交互录屏片段", ext: "mp4", sizeMultiplier: 256 },
    { prefix: "发布构建包", ext: "zip", sizeMultiplier: 180 },
    { prefix: "会议录音备份", ext: "mp3", sizeMultiplier: 110 },
    { prefix: "配置文件快照", ext: "json", sizeMultiplier: 6 },
    { prefix: "组件源码示例", ext: "ts", sizeMultiplier: 12 },
    { prefix: "变更说明记录", ext: "txt", sizeMultiplier: 5 },
  ];

function buildBatchFiles(count: number, labelPrefix: string): SeedTree {
  const entries: SeedTree = {};
  for (let i = 1; i <= count; i++) {
    const template = DEMO_FILE_TEMPLATES[(i - 1) % DEMO_FILE_TEMPLATES.length] as {
      prefix: string;
      ext: string;
      sizeMultiplier: number;
    };
    const indexText = String(i).padStart(2, "0");
    const filename = `${labelPrefix}${indexText}-${template.prefix}.${template.ext}`;
    entries[filename] = "x".repeat(template.sizeMultiplier * 256);
  }
  return entries;
}

/**
 * Playground 专用的 Win11 风格中文演示目录树：
 * - 根目录默认包含 30+ 个文件夹与文件，打开即可触发垂直滚动条以体验滚屏框选与键盘跟随；
 * - 另提供 60 项的“长列表测试”与“空文件夹”目录，覆盖大图标多屏滚动与空目录状态。
 */
export const WIN11_DEMO_SEED: SeedTree = {
  文档: {
    "2026年度产品规划.pdf": "%PDF-1.4 Win11 Explorer Product Roadmap".repeat(64),
    "架构评审纪要.docx": "Win11 文件管理器架构评审纪要".repeat(48),
    "季度预算表.xlsx": "Q1,Q2,Q3,Q4\n100,120,140,160\n".repeat(96),
    "使用说明.md": "# Win11 文件管理器\n\n支持图标视图、详情视图、快捷键与右键菜单。\n",
    历史归档: {
      "v0.1需求草案.md": "# v0.1 需求草案\n",
      "会议录音转写.txt": "讨论了虚拟滚动与自定义适配器的接入方式。",
    },
  },
  图片: {
    "Win11浅色壁纸.png": "PNG_BINARY_PLACEHOLDER_LIGHT".repeat(120),
    "Win11深色壁纸.png": "PNG_BINARY_PLACEHOLDER_DARK".repeat(120),
    "界面原型图.jpg": "JPG_BINARY_PLACEHOLDER_MOCKUP".repeat(90),
    截图: {
      "目录树效果.png": "PNG_BINARY_PLACEHOLDER_TREE".repeat(60),
      "右键菜单参考.png": "PNG_BINARY_PLACEHOLDER_MENU".repeat(60),
    },
  },
  下载: {
    "win-explorer-icons.zip": "ZIP_ARCHIVE_PLACEHOLDER".repeat(200),
    "产品演示录屏.mp4": "MP4_VIDEO_PLACEHOLDER".repeat(320),
    "setup-notes.txt": "pnpm install && pnpm dev",
  },
  项目资料: {
    src: {
      "index.ts": 'export const version = "0.1.0";\n',
      "adapter.ts": "export interface CustomAdapter { list(path: string): Promise<void>; }\n",
    },
    "README.md": "# 项目资料\n\n用于演示代码文件与多层目录结构。\n",
    "package.json": '{\n  "name": "demo-project",\n  "version": "1.0.0"\n}\n',
  },
  长列表测试: {
    子目录A: {},
    子目录B: {},
    ...buildBatchFiles(58, "长列表"),
  },
  空文件夹: {},
  ...buildBatchFiles(30, "示例"),
};

/**
 * 创建预置了中文演示数据的 MemoryAdapter 实例，供 Playground 页面显式注入。
 */
export function createWin11DemoAdapter(
  options: Omit<MemoryAdapterOptions, "seed"> & { seed?: SeedTree } = {}
): MemoryAdapter {
  return new MemoryAdapter({
    seed: options.seed ?? WIN11_DEMO_SEED,
    ...options,
  });
}
