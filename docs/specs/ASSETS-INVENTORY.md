# 图标与字体资源清单（ASSETS-INVENTORY）

本文档记录仓库当前使用的静态视觉资源与设计基准，供开发按需取用。

## 一、矢量图标资源（位于 `packages/ui/src/icons/`）

| 模块 / 来源 | 协议 / 说明 | 用途 |
| :--- | :--- | :--- |
| `@fluentui/react-icons` | MIT | 界面操作图标直接使用原生组件（如 `<CopyRegular className="we:size-4" />`，零二次封装、最佳 Tree-shaking） |
| `packages/ui/src/icons/svg/*.svg` | 内部自用（本地化微软官方 Fluent 矢量 SVG + 补充本地 SVG） | 统一存放 26 个独立 `.svg` 文件（`folder`、`folder-open`、`desktopfolder`、`documentsfolder`、`picturesfolder`、`folder-downloads`、`folder-music`、`folder-videos`、`drive`、`pdf`、`docx`、`xlsx`、`pptx`、`csv`、`markdown`、`photo`、`video`、`audio`、`zip`、`code`、`html`、`xml`、`txt`、`font`、`exe`、`genericfile`），完全离线可用、由 `<FileIcon />` 统一渲染 |

## 二、官方设计参考资源

- **微软官方 Figma Windows UI Kit**：[Windows UI Kit (Community)](https://www.figma.com/design/itw4YnzjhS6SOM1CWnFQfS/Windows-UI-kit-(Community)) —— 用于对照真实 Windows 11 的表面色阶、圆角、阴影、控件尺寸与交互状态。
- **微软官方 Figma Fluent 图标库**：[Microsoft Fluent System Iconography (Community)](https://www.figma.com/design/ukUHQXMq162CM20figOvV9/Microsoft-Fluent-system-iconography-(Community)) —— 用于核对和补充官方矢量图标。

## 三、保留的历史参考位图资源（暂未在运行时引用）

存放路径：`packages/ui/assets/icons/`（保留 `win11/` ~1.3 MB 与 `daedalos/` ~2.9 MB 备用参考）。

## 四、字体策略

参考 `daedalOS` 的 `styles/defaultTheme/formats.ts`（采用纯系统字体栈，未打包字体文件），本项目在 `packages/ui/src/styles/theme.css` 的 `.we-root` 上配置：

```css
font-family: "Segoe UI Variable", "Segoe UI", "Microsoft YaHei UI", system-ui, -apple-system, Roboto, "Helvetica Neue", sans-serif;
```

- **Windows 11**：英文与数字优先命中原生 `Segoe UI Variable`，简体中文命中系统原生界面字体 `Microsoft YaHei UI`（避免回退到较松散的标准 `Microsoft YaHei`）。
- **Windows 10**：命中原生 `Segoe UI` 与 `Microsoft YaHei UI`。
- **macOS / Linux**：平滑降级到 `system-ui` / `Roboto` / `Helvetica Neue`。
