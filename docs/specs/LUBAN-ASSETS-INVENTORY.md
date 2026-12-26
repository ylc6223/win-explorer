# LUBAN 图标与字体资源清单（LUBAN-ASSETS-INVENTORY）

本文档记录 LUBAN 版文件管理器（`@win-explorer/ui/luban` 与 `@win-explorer/luban-explorer`）使用的全部静态视觉资源。

> **硬性约束**：LUBAN 版**严禁**使用 Win11 的 `<FileIcon />`、`packages/ui/src/icons/svg/*.svg` 或 `@fluentui/react-icons`。该约束已写入 `packages/luban-explorer/tests/boundaries.test.ts` 自动检查。

---

## 一、Figma 来源入口

- **产品原稿**：[Figma · 文件管理产品稿](https://www.figma.com/design/oGv2YAHjeMNZKwwNMUTbBC/?node-id=2-5)
- **图标与组件页面**：
  - `组件`（`11:404`）
  - `04 · Components`（`2003:12316`）
  - `05 · Explorer Components`（`2003:12317`）

## 二、目录结构

```text
packages/ui/src/icons/luban/
├── files/             # 设计稿导出的文件与文件夹离线 SVG
├── ui/                # 设计稿导出的界面操作离线 SVG 与中性辅助 SVG
├── LubanFileIcon.tsx  # LUBAN 专属文件/文件夹图标组件
├── LubanIcon.tsx      # LUBAN 专属界面操作图标组件
└── index.ts           # 统一出口（经 packages/ui/src/luban.ts 对外导出）
```

## 三、图标节点映射表

### 1. 文件与文件夹图标（`files/`）

| 本地路径 | 来源与 Figma 节点 ID | 原始尺寸 | 用途 |
| :--- | :--- | :--- | :--- |
| `files/folder.svg` | Figma `2003:12509` | 48 × 48 | 视图与预览面板中的文件夹图标 |
| `files/folder-title.svg` | Figma `30:1186` | 24 × 24 | 标题栏应用图标与路径栏前缀图标 |
| `files/file-generic.svg` | LUBAN 中性离线矢量补充 | 48 × 48 | 无缩略图普通文件的默认图标 |

### 2. 界面操作图标（`ui/`，直接来自 Figma 产品稿）

| 本地路径 | Figma 节点 ID | 原始尺寸 | 用途 |
| :--- | :--- | :--- | :--- |
| `ui/win-minimize.svg` | `8:48` | 16 × 16 | 标题栏最小化按钮 |
| `ui/win-maximize.svg` | `8:49`（按原图层几何绘制） | 16 × 16 | 标题栏最大化按钮 |
| `ui/win-close.svg` | `8:50` | 16 × 16 | 标题栏与弹窗关闭按钮 |
| `ui/drive.svg` | `11:441` | 24 × 24 | 左侧磁盘卡片图标 |
| `ui/chevron-down.svg` | `2003:12409` | 16 × 16 | 侧边栏分组折叠箭头、表格降序箭头 |
| `ui/tag-all.svg` | `2003:12498` | 16 × 16 | 全部标签入口图标 |
| `ui/nav-back.svg` | `2003:12627` | 20 × 20 | 导航栏后退按钮 |
| `ui/nav-forward.svg` | `2003:12631` | 20 × 20 | 导航栏前进按钮 |
| `ui/nav-up.svg` | `2003:12635` | 20 × 20 | 导航栏上一级按钮 |
| `ui/nav-refresh.svg` | `2003:12640` | 20 × 20 | 导航栏刷新按钮 |
| `ui/breadcrumb-chevron.svg` | `2003:12647` | 12 × 12 | 面包屑分隔与子菜单展开箭头 |
| `ui/search.svg` | `2003:12400` | 16 × 16 | 搜索框放大镜图标 |
| `ui/caret-down.svg` | `2003:12404` | 12 × 12 | 搜索范围实心小三角 |
| `ui/sidebar-toggle.svg` | `2003:12679` | 20 × 20 | 左侧边栏与右侧预览面板切换按钮 |
| `ui/folder-new.svg` | `2003:12388` | 16 × 16 | 新建文件夹分裂按钮与菜单项 |
| `ui/webapp.svg` | `2003:12674` | 20 × 20 | WebApp Pro 主按钮示例图标 |
| `ui/cut.svg` | `2003:12697` | 20 × 20 | 剪切 |
| `ui/copy.svg` | `2003:12703` | 20 × 20 | 复制 |
| `ui/paste.svg` | `2003:12707` | 20 × 20 | 粘贴 |
| `ui/rename.svg` | `2003:12711` | 20 × 20 | 重命名 |
| `ui/delete.svg` | `2003:12717` | 20 × 20 | 删除 |
| `ui/upload.svg` | `2003:12724` | 20 × 20 | 上传（预留给 P3） |
| `ui/tools.svg` | `2003:12729` | 20 × 20 | 工具/打开方式（预留给 P2） |
| `ui/menu-actions.svg` | `2003:12413` | 20 × 20 | 命令栏“操作”菜单 |
| `ui/menu-sort.svg` | `2003:12427` | 20 × 20 | 命令栏“排序”菜单 |
| `ui/menu-layout.svg` | `2003:12439` | 20 × 20 | 命令栏“布局”菜单 |
| `ui/dropdown-chevron.svg` | `2003:12394` | 16 × 16 | 下拉菜单箭头 |
| `ui/open.svg` | `I2004:14034;223:1105` | 16 × 16 | 右键菜单“打开”项 |

### 3. 中性辅助状态图标（`ui/`，用于替代 Fluent 通用符号）

`checkmark.svg`、`chevron-up.svg`、`spinner.svg`、`select-all.svg`、`link.svg`、`file-new.svg`、`status-info.svg`、`status-success.svg`、`status-warning.svg`、`status-error.svg`（全部按 `--luban-*` 色板独立绘制为 16 × 16 离线 SVG，不依赖 `@fluentui/react-icons`）。

## 四、字体策略

在 `packages/ui/src/styles/luban/theme.css` 的 `.le-root` 上配置：

```css
font-family: "HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei", system-ui,
  -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
```

- 仓库不随包分发受版权保护的字体文件；本机已安装 `HarmonyOS Sans SC` 时优先命中，未安装时平滑回退到系统无衬线字体。
- 5 组基础文字样式（`Caption` 10px、`Body` 12px、`Current` 12px Medium、`Action` 12px SemiBold、`Label` 14px）统一复用 `.le-text-*` 类名。
