# 图标与字体资源清单（ASSETS-INVENTORY）

本文档记录新仓库已整理存放的静态视觉资源及使用方式，供开发按需取用。

## 一、图标资源

存放路径：`packages/ui/assets/icons/`

| 预设目录 | 来源 | 体积 | 包含内容 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `win11/` | `Win11React`（`blueedgetechno/win11React`） | ~1.3 MB | `ui/`（命令栏/右键菜单操作图标）、`win/`（Win11 文件夹/磁盘/系统图标）、根目录（应用与常见文件图标） | **V1 默认 Win11 预设主力图标集**，包含新建、剪切、复制、粘贴、重命名、删除、排序、视图切换等 Win11 专属图标 |
| `daedalos/` | `daedalOS` / `vite-file-explorer` | ~2.9 MB | `16x16`、`32x32`、`48x48`、`96x96`、`144x144`、`Favicons` | 含 `.webp` 与 `.png` 双格式多尺寸图标，覆盖文件夹、磁盘、压缩包、音视频、图片、PDF、可执行文件等，适合多预设或高清大图标补充 |

### 推荐使用方式（将在 P0-2 / P0-4 封装）
- 优先使用 `.webp` 版本（体积更小，现代浏览器全支持），大图标视图用 `48x48` / `96x96`，列表/详情/树视图用 `16x16` / `32x32`。
- 通过 `packages/ui` 暴露统一的 `IconResolver`（按 `entry.kind` + `entry.extension` 映射图标路径），后续切 `daedalos` 或 `win11` 预设只需改主题配置，业务代码零改动。

## 二、字体策略

参考 `daedalOS` 的 `styles/defaultTheme/formats.ts`（采用纯系统字体栈，未打包字体文件），本项目在 `packages/ui/src/styles/theme.css` 的 `.we-root` 上配置：

```css
font-family: "Segoe UI Variable", "Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", sans-serif;
```

- **Windows 11**：自动命中系统原生 `Segoe UI Variable`。
- **Windows 10**：自动命中系统原生 `Segoe UI`。
- **macOS / Linux**：平滑降级到 `system-ui` / `Roboto` / `Helvetica Neue`。
