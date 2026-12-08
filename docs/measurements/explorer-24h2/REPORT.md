# 资源管理器实测报告

基准来自 **Windows 11 26H2，Build 10.0.26300.9974**，VMware 虚拟机，简体中文，采集日期 2026-12-03。窗口的有效 DPI 为 96，显示缩放为 100%。此报告中的尺寸只对应本轮 Build 与截图条件。

## 测量结果

| 项目 | 常规 | 紧凑 |
| --- | ---: | ---: |
| 导航窗格控件宽度 | 154 px | 154 px |
| 导航窗格行距 | 32 px | 24 px
|
| 导航树每级缩进 | 8 px | 8 px |
| 详细信息视图行距 | 28 px | 21 px |
| 详细信息行的 UIA 边界高度 | 24 px | 22 px |
| 表头高度 | 27 px | 27 px |

普通窗口中，地址栏为 752 × 32 px，搜索框为 306 × 32 px。700 px 窗口的搜索框宽度为 132 px。命令栏和状态栏高度分别为 46 px 与 26 px。浅色右键主菜单的普通菜单项高 32 px，新建下拉和打开方式子菜单中的菜单项高 28 px。大图标视图中测试 PDF 的长文件名显示四行。全部坐标、颜色与取值方法见 [metrics.json](metrics.json)。

## 覆盖与存疑项

按任务表统计 **70 / 86 项有实测值（81.4%）**。按钮组的宽高按控件计，明确分列的宽度、高度、颜色和状态各计一项。深色复测按一组计。同项的普通与紧凑值、局部字形和边缘轮廓不重复计分。

| 窗口与标签 | 导航行 | 命令栏 | 导航窗格 | 详细信息 | 大图标 | 状态栏 | 浮层 | 字号 | 深色复测 |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 7/12 | 13/15 | 7/7 | 10/13 | 11/13 | 6/6 | 4/4 | 11/14 | 0/1 | 1/1 |

- 浅色 `12-tabs.png` 的第二标签内与其上方同列像素都是 `#d7d9e7`。悬停底色保留为 `null`。深色对应样本可区分悬停色与标签栏底色。
- 系统标题按钮未出现在 UIA 树中，只能量到字形。窗口、标签、地址栏、导航选中行、内容区及浮层的名义圆角无法可靠反推。可辨的角部轮廓以像素截面保留。字体记录了各区域字形的像素高度，字号保留为 `null`。
- 导航选中行有整行描边，未观察到独立左侧指示条。普通地址栏与列表悬停行没有可独立量取的描边。新建与面包屑下拉样本未出现独立分隔线。
- 深色样本缺少与浅色一致的详情列表选中、悬停和失焦状态，也没有地址编辑、新建菜单、重命名、框选及大图标画面。状态栏、地址栏和浮层等颜色中的材质已与背景合成，记录的是取样位置的屏幕颜色。
- 导航窗格的 MSAA 边界对应文字框。深层名称可被窗格裁切，缩进按同一分支的文字框起点差计算。UIA 列表控件高度与相邻行起点差分开记录。

## 复测

优先读取同名控件树中的可见元素。等色像素段按含首尾的坐标记录。生成器以窗口可见区域左上角为原点，处理全屏截图时使用同名 JSON 的 `Window - Image` 偏移。像素工具的 CLI 使用 PNG 自身坐标。使用支持 TypeScript 类型擦除的 Node.js 22.6 及以上版本，从仓库根目录运行。

```powershell
node --experimental-strip-types scripts/measure/generate.mts
node --experimental-strip-types scripts/measure/pixels.mts sample docs/measurements/explorer-24h2/screenshots/02-details-select-hover.png 300 489
node --experimental-strip-types scripts/measure/pixels.mts scan docs/measurements/explorer-24h2/screenshots/11-marquee.png 900 375 vertical
node --experimental-strip-types scripts/measure/pixels.mts crop docs/measurements/explorer-24h2/screenshots/10-rename.png 205 420 90 32 rename-crop.png
```

`crop` 的输出路径必须是新文件。生成器读取阶段 0 原件，仅重写 `metrics.json`。


## 阶段 2 令牌化

窗口布局沿用阶段 1 的 **Windows 11 26H2（Build 10.0.26300.9974）** 基准。UI Kit 的 `theme.css` 声明通用按钮、输入框与菜单尺寸。导航、命令、侧栏、状态栏和文件视图尺寸放在 FileExplorer 的 `explorer.css` 中。各声明旁有截图文件名与 `metrics.json` 路径，间距推导所用的边界也在注释中列明。

宿主入口导入两份样式，然后给需要紧凑布局的实例设置密度。

```tsx
import "@win-explorer/ui/styles.css";
import "@win-explorer/file-explorer/styles.css";
import { FileExplorer } from "@win-explorer/file-explorer";

<FileExplorer density="compact" />;
```

常规与紧凑侧栏行距分别为 32 px 和 24 px，侧栏图标起点也随密度切换。详情视图行距令牌为 28 px 和 21 px，UIA 边界高度分别保留为 24 px 和 22 px。两档侧栏宽度均为 154 px。搜索宽度在两个实测窗口宽度之间插值，1280 px 和 700 px 时分别为 306 px 和 132 px。导航按钮、命令栏和状态栏的尺寸由现有组件直接使用。

标签、详情行、大图标及弹出菜单的测量令牌已声明，当前布局框架中这些界面仍在待接入状态。截图内的屏幕坐标、字形墨迹边界、抗锯齿轮廓和某一文件名的换行次数继续保留在测量数据中。浅色失焦选中新增了独立的 Explorer 令牌，深色缺同条件样本，暂复用既有选中色与描边。

### 现有颜色与截图差异

以下值均保留现有实现。半透明、渐变或背景合成产生的截图色需要结合实际表面解释。

| 区域与来源 | 截图中的颜色 | 保留的现有令牌 |
| --- | --- | --- |
| 标签选中和悬停，`12-tabs.png`、`dark-12-tabs.png` | 选中浅色 `#f3f4f8`、深色 `#1c1f2d`，深色悬停 `#131731`。深色标签栏取样为 `#040924`，浅色悬停存疑 | 标签栏尚未接入。顶部继续使用 `--we-bg-chrome` 与原有主题的交互填充 |
| 地址栏和搜索框，`01-details.png`、`dark-01-details.png` | 浅色地址 `#fbfcfd`、搜索 `#fbfcfc`，深色地址 `#292c37`、搜索 `#2b2b35` | `--we-control-bg` 浅色为白色 70.2% 不透明度，深色为白色 5.9% 不透明度 |
| 地址栏编辑态，`06-address-edit.png` | 焦点底线 `#0067c0`，顶边 `#ecedee`；编辑底板 `#ffffff` 与现有浅色高层表面一致 | 焦点沿用 `--we-accent` 浅色 `#005fb8`，描边沿用 `--we-border-control` |
| 命令栏和状态栏，`01-details.png`、`dark-01-details.png` | 浅色均为 `#ffffff`，深色分别为 `#191919`、`#1c1c1c` | `--we-bg-layer-alt` 浅色 `#f9f9f9`、深色 `#282828` |
| 导航窗格深色底板，`dark-01-details.png` | `#191919` | `--we-bg-chrome` 继续随材质改变。详情区底板 `--we-bg-content` 与浅深两种样本一致 |
| 分隔线，`01-details.png`、`compact-01-details.png`、`dark-01-details.png` | 浅色命令栏 `#f0f0f0`、侧栏分组 `#d6d6d6`、表头列线 `#e5e5e5`。深色导航与命令栏分隔 `#3a3a3a`、侧栏分组 `#383838`、表头列线 `#636363` | `--we-border-divider` 浅色为黑色 5.9% 不透明度，深色为白色 8.2% 不透明度 |
| 导航窗格和详情行选中及悬停，`05-navpane-deep.png`、`compact-05-navpane-deep.png`、`02-details-select-hover.png`、`dark-05-navpane-deep.png`。大图标选中见 `04-large-icons.png` | 浅色选中 `#cce8ff`、描边 `#000000`、悬停 `#e5f3ff`。深色导航选中 `#505050`、描边 `#c3c3c3`、悬停 `#4d4d4d` | `--we-item-selected`、`--we-item-selected-border`、`--we-item-selected-hover` 和 `--we-subtle-hover` 保留各自主题色及透明度 |
| 菜单表面和悬停，`07-breadcrumb-dropdown.png`、`08-new-menu.png`、`09-context-menu.png`、`dark-09-context-menu.png` | 浅色下拉 `#fbfcfc` / `#fcfcfc`，右键菜单浅色 `#fcfcfc`、深色 `#2b2b2b`，悬停浅色 `#f2f2f2`、深色 `#383838` | `--we-bg-flyout` 浅色 `rgba(252, 252, 252, .88)`、深色 `rgba(44, 44, 44, .88)`，悬停语义仍为 `--we-subtle-hover` |
| 菜单边线与分隔，`08-new-menu.png`、`09-context-menu.png`、`dark-09-context-menu.png` | 新建菜单顶边 `#eeeeee`，右键分隔浅色 `#ededed`、深色 `#3c3c3c` | `--we-border-flyout` 与 `--we-border-divider` 保留各自主题透明度 |
| 重命名，`10-rename.png` | 描边 `#000000`、选中文本底色 `#0078d7`，编辑底板为 `#ffffff` | 编辑相关的 `--we-border-control`、`--we-focus-outer`、`--we-accent` 与 `--we-bg-elevated` 保留 |
| 框选，`11-marquee.png` | 白色底板上的合成填充 `#aaccee`，描边 `#0078d7` | 浅色 `--we-marquee-bg: rgba(0, 120, 212, .18)`，`--we-marquee-border: #0078d4`。深色本轮无同条件截图 |

### 校验

在 Chromium 中并排渲染 1280 px 浅色实例和 700 px 深色实例，实测了导航按钮、地址与搜索宽高、命令栏、分隔线、侧栏和状态栏，并切换单个实例的密度。验证到常规侧栏行高 32 px、紧凑侧栏行高 24 px，两实例之间的密度互不影响。输入焦点下划线的计算样式为 2 px。

## 阶段 3 叠图对比页

阶段 1 的数据和阶段 2 的令牌均已接入。运行 `pnpm dev` 后可从 Playground 首页进入 `#/measure`。页面标题显示实测系统 Windows 11 26H2，Build 10.0.26300.9974。

- WE-Test 走只读 Mock 适配器。根目录内有 4 个文件夹、10 个文件，项目资料保留到「终版」的完整路径。文件保留原始文件名、精确字节数和 MIME 类型，创建与修改日期统一为 2026-12-03 02:43 UTC。
- 可选全部 21 张原始 PNG。Vite 直接从阶段 0 目录读取资产，并从同名 UIA JSON 读取窗口及图像边界。全屏图按窗口可见区域对齐并裁出叠层，窄窗口图按 700 × 800 px 左上对齐。Web 预览统一保持 1280 × 800 CSS px。
- 可调透明度、切换差异混合、显示或隐藏叠层、切换预览主题与密度，以及打开 8 px / 32 px 网格。选择截图会初始化对应的主题、密度与测试路径。预览主题和密度仍可独立调整。
- 预览使用现有 FileExplorer，加上示例专用文件列表和图标内容，尺寸使用阶段 2 令牌。原生标签栏、菜单、重命名、框选和详细信息窗格等状态由参考截图提供。现有 Web 组件仍按当前功能范围渲染。

在 Chromium 中验证了开发页和生产预览页，包括从首页导航、21 张图逐一加载、全屏裁切、窄图宽度、固定画布，以及各控件的状态变化。WE-Test 文件字节数、MIME 类型、日期和目录结构通过校验，生产构建内的 21 张 PNG 与原件的 SHA-256 一致。另修复了 React StrictMode 重放 Effect 时提前销毁 Finder Store 导致开发模式目录卡在加载中的问题。

`pnpm build`、`pnpm typecheck`、`pnpm test` 和 `git diff --check` 通过。此 Windows 检出使用 CRLF，Biome 以 `pnpm exec biome check packages apps --line-ending=crlf` 校验通过。

## 阶段 4 像素回归

本轮比较阶段 0 的 **Windows 11 26H2，Build 10.0.26300.9974** 原始截图和 `#/measure` 的 FileExplorer 预览。使用 Playwright 1.65.2 和 Chrome 158.0.8127.108，浏览器视口为 1680 × 1120，`deviceScaleFactor` 和页面的 `devicePixelRatio` 均为 1。比较采用 pixelmatch 8.0.0、阈值 `0.10` 与 `includeAA: true`，可见的抗锯齿差异计入结果。

本轮复测归档包含 21 组 Web 截图与差异图，各组目录与原始截图同名（省略扩展名）。逐项像素计数、原图 SHA-256 和工具参数见 [复测结果 JSON](visual-baseline/report.json)。

### 对齐与文字遮罩

- 整体按窗口左上角对齐。全屏基准使用 UIA 的 `Window - Image` 偏移裁出窗口可见区域。窄窗口取左上角共同区域 700 × 800，其余基准取 1280 × 800。各区域列将对应组件各自的左上角对齐，并截取共同宽高。尺寸以像素计。
- Web 端用正常截图和同布局的隐藏文字截图定位文本像素。原生端使用 UIA / MSAA 的标题、树项、表头、单元格和编辑框范围。紧的文本框直接遮罩，过宽的候选框从主底色中分离墨迹并扩一像素。图标字形从候选中排除，弹出菜单遮挡的底层树项和表格单元格受裁剪。半透明背景、裁切文字和 UIA 遗漏的标签仍可能留下少量文字像素。
- 两侧遮罩合并后由 pixelmatch 跳过。差异率为差异像素除以未遮罩的共同像素。遮罩列以共同区域的全部像素为分母。差异图中红色为判差，浅蓝色为遮罩。截图和差异图写入 `test-results/explorer-visual/`，同目录的 `report.json` 提供像素计数、对齐坐标和原件 SHA-256。使用 [pixelmatch 的 ignoreMask](https://github.com/mapbox/pixelmatch/tree/v8.0.0)。

### 差异比例

| 基准截图 | 比较尺寸 | 遮罩 | 整体差异 | 导航栏 | 命令栏 | 侧栏 | 内容区 | 状态栏 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `01-details.png` | 1280 × 800 | 8.14% | **6.45%** | 5.44% | 2.03% | 5.80% | 1.87% | 1.14% |
| `02-details-select-hover.png` | 1280 × 800 | 8.42% | **7.43%** | 5.44% | 2.23% | 5.80% | 3.25% | 1.13% |
| `03-details-inactive.png` | 1280 × 800 | 8.46% | **5.97%** | 3.06% | 2.23% | 5.80% | 6.42% | 1.14% |
| `04-large-icons.png` | 1280 × 800 | 4.31% | **11.19%** | 5.44% | 2.22% | 5.80% | 6.27% | 1.05% |
| `05-navpane-deep.png` | 1280 × 800 | 3.17% | **5.11%** | 5.45% | 2.03% | 6.84% | 0.03% | 1.12% |
| `06-address-edit.png` | 1280 × 800 | 7.73% | **6.44%** | 5.85% | 2.03% | 5.80% | 1.69% | 1.04% |
| `07-breadcrumb-dropdown.png` | 1280 × 800 | 3.21% | **5.01%** | 5.24% | 2.20% | 5.80% | 0.03% | 1.03% |
| `08-new-menu.png` | 1280 × 800 | 8.10% | **6.39%** | 5.44% | 2.03% | 6.59% | 1.71% | 1.04% |
| `09-context-menu.png` | 1280 × 800 | 8.82% | **7.56%** | 5.44% | 2.23% | 5.80% | 3.27% | 1.13% |
| `10-rename.png` | 1280 × 800 | 8.37% | **7.46%** | 5.44% | 2.23% | 5.80% | 3.19% | 1.13% |
| `11-marquee.png` | 1280 × 800 | 8.49% | **20.37%** | 5.44% | 2.23% | 5.80% | 21.71% | 1.14% |
| `12-tabs.png` | 1280 × 800 | 2.85% | **4.84%** | 4.93% | 2.03% | 9.09% | 0.03% | 1.04% |
| `13-narrow.png` | 700 × 800 | 12.67% | **7.96%** | 5.71% | 3.56% | 5.80% | 3.98% | 1.35% |
| `14-details-pane.png` | 1280 × 800 | 9.69% | **8.01%** | 5.44% | 2.86% | 5.80% | 4.62% | 1.14% |
| `15-empty.png` | 1280 × 800 | 3.19% | **5.06%** | 5.48% | 2.03% | 5.80% | 0.03% | 1.03% |
| `compact-01-details.png` | 1280 × 800 | 7.45% | **6.43%** | 5.44% | 2.03% | 5.20% | 1.36% | 1.04% |
| `compact-05-navpane-deep.png` | 1280 × 800 | 3.70% | **5.26%** | 5.45% | 2.03% | 8.77% | 0.04% | 1.03% |
| `dark-01-details.png` | 1280 × 800 | 8.14% | **7.04%** | 1.01% | 2.10% | 6.07% | 2.14% | 6.07% |
| `dark-05-navpane-deep.png` | 1280 × 800 | 3.18% | **6.26%** | 0.99% | 2.10% | 16.47% | 0.07% | 5.98% |
| `dark-09-context-menu.png` | 1280 × 800 | 8.78% | **9.02%** | 1.01% | 2.32% | 6.07% | 4.74% | 5.49% |
| `dark-12-tabs.png` | 1280 × 800 | 2.85% | **5.32%** | 0.82% | 2.10% | 6.06% | 0.07% | 6.01% |

### 对齐限制

- 现有 Web 预览没有原生标题和标签栏。以 `01-details.png` 为例，原生导航栏和命令栏分别从 y=40、89 起，Web 从 y=0、49 起。原生内容区起点是 (161,136)，Web 是 (154,96)。这类偏移会计入整体差异，各区域列把起点移到共同原点再比较。
- 原生列表的选中、悬停、失焦和大图标选中状态，深层导航树的展开与悬停，以及地址栏编辑态当前缺少同状态 Web 预览。面包屑下拉、新建和右键菜单、子菜单、重命名、框选、标签悬停和详情窗格也没有对应的 Web 交互画面。较低的整体值可与大面积共同背景同时出现，例如多标签页样本。
- Web 画布固定为 1280 × 800，`13-narrow.png` 只比较左上 700 × 800 的重叠范围。搜索框、按钮溢出和右侧视图按钮仍遵循各自的窗宽，无法按同一布局匹配。
- 原生 Mica、系统图标和本地 SVG 各自参与比较。Web 与原生边界的颜色差异以及未完全遮住的文字边缘也可能计入差异。两次最终设置重复运行，`dark-01-details.png` 的整体结果在四舍五入后为 7.03% 和 7.04%，其余 20 项的两位小数结果一致。上表采用复跑结果。

### 复测与校验

从仓库根目录构建并启动生产预览。

```powershell
pnpm build
pnpm --filter @win-explorer/playground preview --host 127.0.0.1 --port 5178 --strictPort
```

另一终端执行以下命令。已安装 Chrome 的机器可设置 `EXPLORER_VISUAL_CHANNEL=chrome` 复用现有浏览器。使用其他预览端口时设置 `EXPLORER_VISUAL_URL`。

```powershell
pnpm exec playwright install chromium
pnpm test:visual:explorer
```

21 张基准均生成 Web 截图与差异图，原件 SHA-256 一致。差异图的红色与浅蓝像素数已分别核对为差异数和遮罩数。构建、仓库类型检查、单元测试、视觉脚本类型检查和 `git diff --check` 通过。Biome 在 Windows 检出上按 CRLF 校验 `packages` 和 `apps` 共 154 个文件，视觉脚本也通过单独校验。
