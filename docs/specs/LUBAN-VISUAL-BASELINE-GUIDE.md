# LUBAN 视觉参照物、验收标准与后续补图指南

本文说明在还原 LUBAN 版文件管理器界面时，样式和图标以什么为唯一参照物、日常如何验收，以及后续 P2 / P3 如何补充 Figma 基准截图。

---

## 一、唯一参照物：有分歧时以谁为准

LUBAN 版与 Win11 主线视觉体系完全独立。遇到样式、布局或图标分歧时，按以下顺序裁决：

| 验收维度 | 唯一参照物 | 说明 |
| :--- | :--- | :--- |
| **骨架、尺寸、间距、圆角与排版** | `docs/measurements/luban-figma/screenshots/` 与 `metrics.json` | 直接取自 Figma 产品稿（`oGv2YAHjeMNZKwwNMUTbBC`）1× 导出图与图层坐标。 |
| **主题色、文字层级与控件尺寸** | `packages/ui/src/styles/luban/theme.css` 中的 `--luban-*` 变量 | 对应 Figma `02 Foundations` / `04 Dimensions` 变量体系，禁止使用 Win11 的 `--we-*` 变量。 |
| **文件与界面操作图标** | `packages/ui/src/icons/luban/` 下的离线 SVG | **严禁使用 Win11 的 `<FileIcon />` 或 `@fluentui/react-icons`**；全部图标必须从 Figma 产品稿 `03 Icons` / `05 Explorer Components` 导出。 |
| **功能边界与扩展协议** | [LUBAN-EXPLORER-SPEC.md](LUBAN-EXPLORER-SPEC.md) 与当前里程碑验收文档 | 命令栏主业务按钮等通过 `renderCommandBarActions` 插槽传入，不把演示文案写死在组件库内。 |

---

## 二、日常如何做视觉验收

### 1. 人工验收：看对比页和演示页

启动 Playground（`pnpm dev`，默认 `http://localhost:5178`）后重点看：

1. **看还原度：`#/luban-compare`（LUBAN 真组件对比页）**
   - 默认为**左右分栏**，左边是真实 `<LubanFileExplorer />`（配好与设计稿一致的 Mock 数据），右边是 Figma 1× 基准图；需要逐像素检查对齐时，切到**叠图对比**模式。
   - 按当前里程碑逐张核对（P1 覆盖 `A01`、`A04`、`A05`、`A07`、`B01 ~ B05`、`C02`、`I01`）。
2. **验交互：`#/luban-explorer` 与 `#/luban-embed`**
   - 按当前里程碑的验收文档核对窗口/内嵌双模式、侧栏折叠与调宽、P1 五种基础视图及 P2 分栏视图的切换、预览面板、右键菜单、重命名、删除、冲突处理与双实例隔离。

### 2. 自动化视觉检查：`pnpm visual:audit:luban`

每次大改样式、替换图标或里程碑收尾前，先执行构建，再运行自动化视觉审计脚本：

```sh
# 按里程碑范围体检（支持 p1 / p2 / p3 / all）
pnpm visual:audit:luban --scope p1

# 只复测指定的一两张画板
pnpm visual:audit:luban --only A01-default,B05-details
```

脚本会 1:1 截取 `#/luban-compare` 中的真实 `<LubanFileExplorer />`，与 `docs/measurements/luban-figma/screenshots/` 做像素比对，在 `test-results/luban-visual-audit/<scope>/` 下生成：
- `SUMMARY.md`：按 **标题栏 / 侧边栏 / 路径搜索栏 / 命令栏 / 内容区 / 预览面板 / 状态栏** 7 个区域统计差异率，并标注相比上一轮的变化；
- `report.json`：机器可读的完整指标；
- `<用例名>/triptych.png`：横排三联对比图（左：Figma 基准图｜中：Web 真实组件｜右：红色差异热力图）。

### 3. 验收边界：哪些必须修，哪些直接放过

差异率用于快速发现客观错位和错色，不以强刷 `0%` 为目标：

- **必须修**：
  1. 混用了 Win11 `<FileIcon />`、`@fluentui/react-icons` 或 `--we-*` 变量；
  2. 布局、区域宽高、间距、行高、圆角、边框与分割线位置不对；
  3. 背景色、文字色、强调蓝、选中态、悬停态、禁用态与设计稿不符；
  4. 图标尺寸、对齐方式或颜色与设计稿不一致。
- **直接放过**：
  1. 本机未安装 `HarmonyOS Sans SC` 回退到系统无衬线字体带来的轻微笔画粗细差异；
  2. 属于后续里程碑、尚未实现的交互或占位区域（例如 P1 阶段的 `B06 分栏视图`）；
  3. 仅用于设计稿演示的业务硬编码文案（如具体用户名或演示路径，用等价的 Mock 数据即可）。

---

## 三、后续 P2 / P3 补充 Figma 基准图的步骤

1. 通过 Figma MCP 的 `get_metadata` 查出对应分区的画板节点 ID（例如 P2 的 `B06`、E、F 分区，P3 的 G、H 分区）。
2. 调用 `get_screenshot`（`fileKey: "oGv2YAHjeMNZKwwNMUTbBC"`，`maxDimension: 2048`）以 1× 原始尺寸导出 PNG。
3. 保存到 `docs/measurements/luban-figma/screenshots/`（命名遵循 `<画板编号>-<slug>.png`），并在 `docs/measurements/luban-figma/metrics.json` 的 `screens` 数组中登记 `file`、`nodeId`、`title`、`scope`、`layoutMode`、`viewMode`、`previewOpen`、`width`、`height`。
4. 在 `#/luban-compare` 中补齐对应画板的 Mock 数据映射，并在 `scripts/measure/luban-visual-audit.mts` 中确认该 `scope` 已收录新画板。
