# 任务说明：Windows 11 资源管理器视觉测量与叠图对比

> 本文件是交给 AI 编码代理（如 Codex）的任务书。执行前必须先阅读仓库根目录 `AGENTS.md`，并遵守其中全部规范（简体中文、三层组件分层、`we:` 前缀、令牌溯源等）。

---

## 一、背景与目标

本仓库要用 Web 技术还原近乎原生的 Windows 11（24H2）资源管理器 UI。颜色令牌已经以 `microsoft-ui-xaml` 为准写在 `packages/ui/src/styles/theme.css` 中，**缺的是 Explorer 专属的布局尺寸参数**（行高、缩进、内边距、表头、选中样式等），以及各状态下的实测颜色。

开发者已准备好 Windows 11 虚拟机（显示缩放已设为 100%），**你运行在该虚拟机内部**，可以直接操作桌面。截图清单与拍摄条件见 `README.md`；截图保存到本目录的 `screenshots/`（100% 缩放，1 像素 = 1 CSS px）。

**总目标**：自动拍摄基准截图并采集 UI 控件坐标 → 提取测量数据 → 写成令牌 → 在 Playground 中搭建叠图对比页，用于后续逐组件校准。

---

## 二、输入资料

| 资料 | 路径 | 说明 |
|---|---|---|
| 协作规范 | `AGENTS.md` | 必读 |
| 截图清单与拍摄条件 | `docs/measurements/explorer-24h2/README.md` | 每张截图的画面状态、测试目录 `WE-Test` 的文件列表 |
| 基准截图 | `docs/measurements/explorer-24h2/screenshots/*.png` | 共 21 张，由阶段 0 生成 |
| UI 控件树 | `docs/measurements/explorer-24h2/uia/*.json` | 由阶段 0 生成，与截图一一对应 |
| 现有令牌 | `packages/ui/src/styles/theme.css` | 颜色、圆角等 |
| 需求与进度 | `docs/ROADMAP.md` | 了解各组件所处阶段 |
| 现有业务组件 | `packages/file-explorer/src/components/` | 叠图对比的对象 |

---

## 三、分阶段任务（每个阶段完成后停下来汇报，确认后再进入下一阶段）

### 阶段 0：在虚拟机中自动拍摄截图并采集控件树

**运行环境**：Windows 11 24H2 虚拟机，Windows PowerShell 5.1 或 PowerShell 7，当前已登录用户的**交互式桌面会话**（不要在 SSH 或服务会话中运行，否则无法截图和操作界面）。

1. **环境检查**（任一项不满足就停下来汇报，不要自行修改）：
   - 显示缩放为 100%：读取 `HKCU:\Control Panel\Desktop\WindowMetrics` 的 `AppliedDPI`，应为 96。
   - 记录 Build 号（`[Environment]::OSVersion` 加上注册表 `HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion` 的 `DisplayVersion` 与 `UBR`），填入 `README.md` 文末。
2. **编写自动化脚本** `scripts/capture/capture-explorer.ps1`，按 `README.md` 的截图清单逐张完成以下步骤：
   - 用 `README.md` 中的脚本创建 `WE-Test` 测试目录。
   - 打开资源管理器并导航到指定目录；通过 `Shell.Application` COM 对象设置视图模式（详细信息 / 大图标等）。
   - 用 `MoveWindow` 固定窗口尺寸与位置；截图区域用 `DwmGetWindowAttribute(DWMWA_EXTENDED_FRAME_BOUNDS)` 获取可见边界，**排除 Win11 窗口周围的不可见缩放边框**。
   - 悬停、点击、拖拽：用 `SetCursorPos` / `SendInput`（或 `mouse_event`）模拟；按键（F2、Ctrl+T、Alt+Shift+P）用 `SendInput` 或 `WScript.Shell.SendKeys`；必要时用 UI Automation（`System.Windows.Automation`）定位按钮和菜单项后再操作。每次操作后等待 500～1000ms，让动画结束。
   - 截图：普通画面截取窗口可见区域；菜单、下拉等弹出层截取全屏。使用 `System.Drawing` 的 `CopyFromScreen`，保存为 PNG，文件名与 `README.md` 一致。
   - **主题切换**：修改 `HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize` 的 `AppsUseLightTheme` 与 `SystemUsesLightTheme`，然后重新打开资源管理器窗口。
   - **紧凑视图切换**：修改 `HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced` 的 `UseCompactMode`，然后重新打开资源管理器窗口。
   - **脚本结束时必须把主题、紧凑视图等设置恢复成运行前的值。**
3. **采集控件树**：每拍一张截图，同时用 UI Automation 遍历该资源管理器窗口（含弹出菜单），把每个元素的 `ControlType`、`Name`、`AutomationId`、`ClassName`、`BoundingRectangle`（换算为相对窗口可见区域左上角的坐标）写入 `uia/<截图同名>.json`。这些坐标是阶段 1 最精确的测量来源。
4. **自检**：拍完后逐张查看截图，确认画面状态与 `README.md` 描述一致（菜单确实展开、悬停确实生效、框选矩形可见等）。不一致的重拍；多次重拍仍失败的，在报告中列出。

**验收**：21 张截图与 21 份控件树 JSON 齐全且画面状态正确；系统设置已恢复；汇报中列出 Build 号和失败或存疑的截图。

### 阶段 1：像素测量工具与测量数据

1. 在 `scripts/measure/` 下用 TypeScript（Node ≥ 22）编写像素测量辅助脚本，依赖仅允许 `pngjs`（作为根目录 devDependency）。提供以下能力：
   - `sample(file, x, y)`：读取指定像素的 RGBA。
   - `scan(file, x, y, direction)`：沿水平或垂直方向扫描，输出颜色连续段的起止坐标（用于量边界、间距、行高）。
   - `crop(file, x, y, w, h, out)`：裁剪局部区域并输出 PNG，方便查看。
2. **优先使用 `uia/*.json` 中的控件坐标**；控件树没有覆盖的细节（内边距、指示条、颜色等）再查看截图找到大致坐标，用脚本精确扫描。**禁止凭目测估值**。
3. 按下面的“测量项清单”逐项测量，结果写入 `docs/measurements/explorer-24h2/metrics.json`，格式如下：

```json
{
  "meta": { "build": "见 README 文末", "scale": 100 },
  "navPane": {
    "rowHeight": {
      "normal": 32,
      "compact": 24,
      "source": "05-navpane-deep.png 与 compact-05-navpane-deep.png，x=40 处垂直扫描"
    }
  }
}
```

   - **每个数值必须带 `source`**，写明截图文件名和测量方式。
   - 无法从截图确定的项写 `null`，并在 `note` 中说明原因，不得编造。

4. **测量项清单**（常规与紧凑两种密度都有截图的要分别记录）：

| 区域 | 测量项 |
|---|---|
| 窗口与标签栏 | 窗口圆角、标签栏高度、标签高度 / 宽度 / 圆角、标签内图标与文字间距、关闭按钮尺寸、“+”按钮尺寸、标题栏按钮宽高、标签悬停与选中背景色 |
| 导航行 | 行高、返回 / 前进 / 上一级 / 刷新按钮尺寸与间距、地址栏高度 / 圆角 / 背景 / 描边、面包屑分段内边距与分隔箭头尺寸、搜索框宽度与高度、编辑态样式 |
| 命令栏 | 行高、各按钮宽高、图标尺寸、按钮间距、分隔线高度与颜色、“...”溢出按钮 |
| 导航窗格 | 宽度、行高、每级缩进、展开箭头尺寸与位置、图标左边距、图标与文字间距、选中背景色 / 圆角 / 左侧指示条尺寸与颜色、悬停背景色、分组分隔线 |
| 详细信息视图 | 内容区背景与圆角、表头高度、列分隔线、默认列宽、行高、图标与文字间距、选中 / 悬停 / 失焦选中背景色与描边 |
| 图标视图 | 大图标单元格宽高、图标尺寸、图标与文字间距、长文件名换行行数、选中框样式 |
| 状态栏 | 高度、文字左边距、各段间距、右侧视图按钮尺寸 |
| 浮层 | 右键菜单与下拉菜单的圆角、内边距、菜单项高度、图标列宽、分隔线、顶部快捷图标条按钮尺寸；重命名文本框；框选矩形填充与描边色 |
| 字体 | 各区域文字字号（通过文字像素高度与基线推断，无法确定时写 `null`） |
| 深色主题 | 对 `dark-*` 截图重复颜色类测量（几何尺寸只抽查） |

**验收**：`metrics.json` 覆盖上表至少 80% 的项，每项有 `source`；附一份简短的中文测量报告，列出无法测量的项和存疑项。

### 阶段 2：令牌化

1. 通用控件参数（按钮尺寸、菜单项高度等）补充或校正到 `packages/ui/src/styles/theme.css`。
2. Explorer 专属布局参数放在 `packages/file-explorer` 的样式层，以 `--we-explorer-*` 命名，**不要放进 UI Kit**。
3. 通过 `.we-root[data-density="compact"]` 支持紧凑密度切换。
4. 所有新值在注释中标注来源：`/* Explorer 24H2 实测：05-navpane-deep.png */`。
5. 与现有颜色令牌冲突时，**不要直接覆盖**，在报告中列出差异，由开发者决定。

**验收**：令牌与 `metrics.json` 一一对应；`pnpm build`、`pnpm typecheck`、`pnpm exec biome check packages apps` 全部通过。

### 阶段 3：Mock 数据与叠图对比页

1. 按 `README.md` 中 `WE-Test` 测试目录的结构与文件名，在 Playground 中准备一份一致的 Mock 数据（名称、类型、大小一致；日期统一为固定值）。
2. 新增 Playground 页面 `#/measure`（在 `apps/playground/src/pages/` 新建，并登记到 `routes.ts` 的 `DEMO_ROUTES`）：
   - 左侧下拉选择基准截图；页面渲染 1280×800 的 `<FileExplorer />`，并把截图以绝对定位叠在上方。
   - 控件：叠层透明度滑块、`mix-blend-mode: difference` 切换、显示 / 隐藏叠层、浅色 / 深色与常规 / 紧凑切换、像素网格开关。
   - 截图通过 Vite 静态资源方式引入，不要复制到 `packages/` 中。
3. 叠图页本身用 `@win-explorer/ui` 的组件搭建，遵守三层组件分层规则。

**验收**：`pnpm dev` 后访问 `#/measure` 可正常叠图；四项校验命令全部通过。

### 阶段 4（可选，后续再做）：Playwright 视觉回归
在 `deviceScaleFactor: 1` 下截取 `#/measure` 中的组件，与基准截图用 `pixelmatch` 对比，遮掉文字区域后输出差异比例。

---

## 四、约束

- 不得修改 `packages/ui/src/components/ui/`（shadcn 基础组件层，只读）和 `reference/`。
- 阶段 0 结束后，不得修改或重新压缩 `screenshots/` 中的原始截图。
- 阶段 0 只允许修改上文列出的注册表项（主题、紧凑视图）并在结束时恢复；不得修改显示缩放、安装软件或改动其他系统设置。
- 不得引入任务说明之外的新依赖；确实需要时先说明理由。
- 文档、注释、提交信息一律使用简体中文；不要提交 `.agents/` 目录。
- 每个阶段结束时汇报：改了哪些文件、校验命令结果、遗留问题。
