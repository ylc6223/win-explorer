import { MemoryAdapter, type MemoryAdapterOptions, type SeedTree } from "@win-explorer/core/memory";

/**
 * Playground 专用的 Win11 风格中文演示目录树，覆盖文档、图片、下载、项目资料及常见扩展名。
 */
export const WIN11_DEMO_SEED: SeedTree = {
  文档: {
    "2026年度产品规划.pdf": "%PDF-1.4 Win11 Explorer Product Roadmap",
    "架构评审纪要.docx": "Win11 文件管理器架构评审纪要",
    "季度预算表.xlsx": "Q1,Q2,Q3,Q4\n100,120,140,160",
    "使用说明.md": "# Win11 文件管理器\n\n支持图标视图、详情视图、快捷键与右键菜单。\n",
    历史归档: {
      "v0.1需求草案.md": "# v0.1 需求草案\n",
      "会议录音转写.txt": "讨论了虚拟滚动与自定义适配器的接入方式。",
    },
  },
  图片: {
    "Win11浅色壁纸.png": "PNG_BINARY_PLACEHOLDER_LIGHT",
    "Win11深色壁纸.png": "PNG_BINARY_PLACEHOLDER_DARK",
    "界面原型图.jpg": "JPG_BINARY_PLACEHOLDER_MOCKUP",
    截图: {
      "目录树效果.png": "PNG_BINARY_PLACEHOLDER_TREE",
      "右键菜单参考.png": "PNG_BINARY_PLACEHOLDER_MENU",
    },
  },
  下载: {
    "win-explorer-icons.zip": "ZIP_ARCHIVE_PLACEHOLDER",
    "产品演示录屏.mp4": "MP4_VIDEO_PLACEHOLDER",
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
