# Win Explorer · Figma 交互设计稿交接清单（Gemini）

这份清单供 Gemini 制作 Win Explorer 展示稿时使用。观众应当能从一个完整的文件管理器界面进入常见操作流程，设计人员也能在同一份文件里修改组件、主题和布局。

**已确认的范围**是 `packages/file-explorer` 目前已经实现的功能。[Figma 原稿](https://www.figma.com/design/JaXTz6NBNpm3w3I4KEI2nA/Win-Explorer?node-id=4-2) 已建立。前十二节保留原交接要求，实测差异和字体来源见[第十三节](#visual-check)。

## 一、Figma 文件整体规划

建议在同一个 Figma Design 文件里建立以下 10 个页面。对外展示时，优先引导观众浏览封面、总览、完整界面和可点击原型。

| 页面 | 内容 | 用途 |
| --- | --- | --- |
| 00 · Cover | 封面、产品主视觉、演示入口 | 对外展示 |
| 01 · Overview | 核心界面、浅深色对照、功能总览 | 快速了解产品 |
| 02 · Foundations | 色彩、字体、间距、圆角、阴影、材质 | 设计规范 |
| 03 · Icons | 文件、文件夹与操作图标 | 复用图标 |
| 04 · Components | 通用 Win11 基础控件及变体 | UI Kit |
| 05 · Explorer Components | 文件管理器业务组件及变体 | 复用业务组件 |
| 06 · Screens | 完整界面和各类业务状态 | UI 设计稿 |
| 07 · Interaction | 操作步骤、状态变化、异常分支 | 交互说明 |
| 08 · Prototype | 串联好的可点击原型 | 实际演示 |
| 09 · Themes & Layout | 浅深色、材质、密度、窗口尺寸 | 展示适配能力 |

## 二、完整 UI 页面清单

FileExplorer 在同一个容器里切换目录、视图和操作状态。建议为主要场景建立完整 Frame，保留导航栏、命令栏、目录树、内容区和状态栏的联动。菜单和弹窗可复用浮层。下列 71 个编号便于交接和核对，同一个 Frame 可以覆盖多个状态。

建议直接沿用 [Playground 中文演示数据](../../apps/playground/src/fixtures/win11DemoSeed.ts)。以下是目录节选。

```text
此电脑
├── 文档
│   ├── 历史归档
│   ├── 2026年度产品规划.pdf
│   ├── 架构评审纪要.docx
│   ├── 季度预算表.xlsx
│   └── 使用说明.md
├── 图片
│   └── 截图
├── 下载
├── 项目资料
│   └── src
├── 长列表测试
└── 空文件夹
```

### 2.1 文件浏览

| 编号 | 展示画面 | 展示内容 |
| --- | --- | --- |
| A01 | 此电脑 · 详细信息 | 默认主界面和完整布局 |
| A02 | 此电脑 · 大图标 | 文件与文件夹网格 |
| A03 | 文档目录 | PDF、Word、Excel、Markdown 等文件 |
| A04 | 图片目录 | 图片类型图标、大图标排列 |
| A05 | 深层目录 | 多级目录树与面包屑路径 |
| A06 | 长列表 | 内容滚动、吸顶表头 |
| A07 | 空文件夹 · 详细信息 | 保留表头，显示空目录提示 |
| A08 | 空文件夹 · 大图标 | 直接显示空目录提示 |
| A09 | 窄窗口 | 搜索框收缩、命令栏折叠 |
| A10 | 紧凑布局 | 缩小目录树和文件行的间距 |

### 2.2 导航与地址栏

| 编号 | 展示画面 | 展示内容 |
| --- | --- | --- |
| B01 | 默认导航栏 | 后退、前进、上一级、刷新 |
| B02 | 目录树展开 | 多层级结构与当前目录 |
| B03 | 目录树失焦 | 当前目录的非激活选中态 |
| B04 | 面包屑导航 | 点击上级目录 |
| B05 | 面包屑子目录菜单 | 展开箭头，当前分支加粗 |
| B06 | 面包屑溢出菜单 | 长路径折叠为省略号 |
| B07 | 地址栏编辑 | 路径文本全选、输入焦点 |
| B08 | 地址输入错误 | 保留输入内容与焦点，显示错误提示 |
| B09 | 调整侧栏宽度 | 拖动分隔线及调整后的布局 |

### 2.3 文件选择

| 编号 | 展示画面 | 展示内容 |
| --- | --- | --- |
| C01 | 文件悬停 | 行背景变化、复选框显现 |
| C02 | 单选文件 | 选中背景、命令栏可用状态 |
| C03 | 单选文件夹 | 文件夹相关操作 |
| C04 | 连续多选 | Shift 范围选择 |
| C05 | 非连续多选 | Ctrl/Cmd 追加选择 |
| C06 | 部分选中 | 表头复选框半选 |
| C07 | 全选 | 表头复选框勾选、状态栏计数 |
| C08 | 鼠标框选 | 蓝色半透明选区 |
| C09 | 失焦选中 | 浅色主题下显示灰色选中背景 |
| C10 | 键盘焦点 | 焦点边框与选中状态分别呈现 |
| C11 | 大图标多选 | 网格选中与复选框 |
| C12 | 剪切状态 | 文件图标或内容淡化 |

### 2.4 命令栏与菜单

| 编号 | 展示画面 | 展示内容 |
| --- | --- | --- |
| D01 | 新建菜单 | 文件夹、文本文档 |
| D02 | 排序菜单 | 名称、修改日期、类型、大小 |
| D03 | 排序方向 | 递增、递减 |
| D04 | 查看菜单 | 大图标、详细信息 |
| D05 | 更多菜单 | 窄窗口收纳的命令，全部命令可见时禁用更多按钮 |
| D06 | 文件右键菜单 | 剪切、复制、重命名、删除、打开、复制文件地址 |
| D07 | 文件夹右键菜单 | 增加“粘贴到此文件夹” |
| D08 | 多选右键菜单 | 保留选区，展示多选时的操作权限 |
| D09 | 空白区域右键菜单 | 粘贴、查看、排序方式、刷新、新建 |
| D10 | 查看二级菜单 | 切换视图 |
| D11 | 排序二级菜单 | 排序字段与方向 |
| D12 | 新建二级菜单 | 创建文件夹或文本文档 |

### 2.5 文件操作

| 编号 | 展示画面 | 展示内容 |
| --- | --- | --- |
| E01 | 新建文件夹 | 自动选中并进入重命名 |
| E02 | 新建文本文档 | 默认名称、保留扩展名 |
| E03 | 文件重命名 | 默认选中文件名主体 |
| E04 | 文件夹重命名 | 默认选中完整名称 |
| E05 | 大图标重命名 | 居中编辑框 |
| E06 | 非法名称 | 输入框下方显示错误气泡 |
| E07 | 名称重复 | 保持编辑态并提示 |
| E08 | 复制文件 | 粘贴命令变为可用 |
| E09 | 剪切文件 | 原文件淡化 |
| E10 | 同目录复制 | 自动生成副本 |
| E11 | 跨目录粘贴 | 目标目录内容更新 |
| E12 | 同名冲突 | 替换、跳过、保留两者、取消 |
| E13 | 删除文件 | 单文件永久删除确认 |
| E14 | 删除文件夹 | 文件夹永久删除确认 |
| E15 | 批量删除 | 多个项目永久删除确认 |
| E16 | 操作完成 | 删除结果、复制地址反馈 |

### 2.6 搜索与异常状态

| 编号 | 展示画面 | 展示内容 |
| --- | --- | --- |
| F01 | 搜索默认态 | 在当前目录中搜索 |
| F02 | 搜索聚焦 | 输入框焦点、光标 |
| F03 | 搜索输入中 | 关键词、清空按钮 |
| F04 | 正在搜索 | 显示搜索状态，保留已有内容 |
| F05 | 搜索结果 | 匹配的文件列表 |
| F06 | 搜索无结果 | “没有与搜索条件匹配的项。” |
| F07 | 搜索失败 | 错误轻提示、保留已有列表 |
| F08 | 不支持搜索 | 搜索框禁用并提示原因 |
| F09 | 目录加载中 | 加载提示 |
| F10 | 目录加载失败 | 错误信息、重试按钮 |
| F11 | 操作失败 | 错误 Toast |
| F12 | 部分操作失败 | 警告 Toast |

搜索和部分文件操作取决于数据源适配器。可以预设不同的数据源能力和请求结果，分别呈现可用、禁用、失败和恢复状态。

## 三、可点击交互原型

建议为每条流程设置独立的 Flow 起点，也允许从主界面进入。复用相同的示例目录和文件名，让观众跟得上每一步的变化。

### Flow 01 · 浏览文件夹

```mermaid
flowchart LR
    A[此电脑] --> B[进入文档]
    B --> C[进入历史归档]
    C --> D[面包屑返回文档]
    D --> E[后退]
    E --> F[前进]
    F --> G[上一级]
```

展示目录树自动展开、当前节点高亮、地址栏更新和导航按钮的启用与禁用。点击目录树箭头只展开或折叠子目录，点击目录行才跳转。

### Flow 02 · 文件选择与批量操作

```mermaid
flowchart LR
    A[默认列表] --> B[悬停文件]
    B --> C[单选]
    C --> D[追加多选]
    D --> E[状态栏更新]
    E --> F[右键菜单]
    F --> G[批量删除确认]
    G --> H[删除成功]
```

右键单击已选中的项目会保留多选，右键单击选区外的项目会先单选该项。确认框应明确说明永久删除且无法撤销。

### Flow 03 · 新建与重命名

```mermaid
flowchart TD
    A[点击新建] --> B[选择文件夹]
    B --> C[进入原地重命名]
    C --> D{名称校验}
    D -->|通过| E[创建并改名完成]
    D -->|重复或非法| F[显示错误气泡]
    F --> C
    C -->|Esc| G[取消改名]
```

新建成功后，组件已创建带默认名称的项目。按 Enter 或移开焦点提交名称，按 Esc 结束编辑并保留原名。

### Flow 04 · 复制、剪切与粘贴

```mermaid
flowchart TD
    A[选择文件] --> B[复制或剪切]
    B --> C[进入目标文件夹]
    C --> D[粘贴]
    D --> E{是否存在同名文件}
    E -->|否| F[操作完成]
    E -->|是| G[冲突处理弹窗]
    G --> H[替换]
    G --> I[跳过]
    G --> J[保留两者]
    G --> K[取消]
    H --> F
    I --> F
    J --> F
```

建议重点演示跨目录冲突。可先将“架构评审纪要.docx”复制到“历史归档”，再重复复制。选择“保留两者”后展示带编号的新文件。同目录复制自动生成副本，同目录剪切后粘贴会忽略该操作。

### Flow 05 · 视图切换与排序

- [ ] 从详细信息切换为大图标，再切回详细信息。
- [ ] 点击列头切换排序方向，更新箭头和文件顺序。
- [ ] 在排序菜单切换字段。
- [ ] 分别通过状态栏和右键菜单切换视图。

### Flow 06 · 文件搜索

- [ ] 点击搜索框，输入预设关键词。
- [ ] 显示搜索中状态和匹配结果。
- [ ] 换成没有匹配项的关键词，显示空结果提示。
- [ ] 点击清空或按 Esc 返回目录。

### Flow 07 · 地址栏导航

- [ ] 点击面包屑，展开子目录菜单和折叠的上级路径。
- [ ] 点击地址栏空白处切入编辑态，输入正确路径并跳转。
- [ ] 输入错误路径，保留文本和焦点并显示提示。

### Flow 08 · 框选与键盘导航

- [ ] 从空白处开始拖动，展示选区变化，松开后保持多选。
- [ ] 点击空白取消选择。
- [ ] 用方向键移动焦点，按住 Shift 连选，用 Space 切换焦点项的选中状态。
- [ ] 展示详细信息的一维导航和大图标的二维导航。

### Flow 09 · 布局与主题展示

- [ ] 浅色切换到深色，Mica 切换到 Solid。
- [ ] 常规密度切换到紧凑密度，宽窗口缩小为窄窗口。
- [ ] 拖动侧栏分隔线调整宽度，双击恢复默认宽度。

主题、材质和密度来自外部参数。建议把切换控件放在演示入口，文件管理器内部沿用实际布局。

### Flow 10 · 异常与恢复

- [ ] 目录加载失败 → 重试 → 加载成功。
- [ ] 重命名失败 → 修正名称 → 提交成功。
- [ ] 删除确认 → 取消并返回原选区。
- [ ] 搜索失败 → 清空搜索。
- [ ] 批量删除部分失败 → 展示警告。

### 原型交互建议

| 交互 | 原型表现 |
| --- | --- |
| 按钮悬停、按下 | Interactive Components |
| 菜单、二级菜单 | Overlay |
| 删除确认、冲突处理 | Modal Overlay |
| 目录跳转 | Frame Navigation |
| 复选、多选、命令启用 | Variables + Component Variants |
| 浅深色切换 | Variable Modes |
| 加载与反馈 | After Delay |
| 拖动框选 | 预设拖动过程与结果 |
| 自由文本输入 | 预设输入过程与校验分支 |
| 文件复制、删除 | 预设数据变化与操作结果 |
| 键盘组合操作 | 支持的按键交互及对应状态演示 |

在交互说明页标明模拟的步骤。任意文件名输入、连续框选和文件系统读写等真实操作可以通过 Playground 演示。

## 四、通用 Win11 基础组件

以 [Win11 UI Kit](../../packages/ui/src/components/win11/) 为依据。表中的英文名是建议的 Figma 组件名，便于其他桌面应用复用。

### 4.1 基础控件

| 组件 | Figma 组件名 | 主要变体 |
| --- | --- | --- |
| 按钮 | `Button` | Subtle、Standard、Accent、Selected |
| 图标按钮 | `IconButton` | 默认、选中、禁用 |
| 下拉按钮 | `DropdownButton` | 图标文字、仅图标、展开 |
| 输入框 | `Input` | 默认、聚焦、输入、禁用 |
| 复选框 | `Checkbox` | 未选、选中、半选 |
| 分隔线 | `Divider` | 水平、垂直 |
| 面包屑项 | `Breadcrumb/Item` | 默认、当前、悬停 |
| 面包屑箭头 | `Breadcrumb/Chevron` | 默认、悬停、展开 |
| 面包屑溢出 | `Breadcrumb/Overflow` | 默认、展开 |
| 面包屑容器 | `Breadcrumb` | 完整路径、折叠路径 |

### 4.2 菜单与浮层

| 组件 | Figma 组件名 | 主要变体 |
| --- | --- | --- |
| 下拉菜单 | `Menu/Dropdown` | 常规、带图标 |
| 右键菜单 | `Menu/Context` | 文件、目录、空白 |
| 菜单项 | `Menu/Item` | 普通、单选、子菜单、禁用 |
| 菜单分隔线 | `Menu/Separator` | 水平 |
| 快捷操作栏 | `Menu/QuickActions` | 文件操作、粘贴 |
| 快捷操作按钮 | `Menu/QuickAction` | 默认、悬停、禁用 |
| 对话框 | `Dialog` | 确认、选择操作 |
| 对话框遮罩 | `Dialog/Overlay` | 浅色、深色 |
| 轻提示 | `Toast` | Info、Success、Warning、Error |
| 输入错误气泡 | `ValidationBubble` | 校验失败、名称重复 |

### 4.3 通用组件状态

各控件按实际交互选用以下状态，避免为无效组合建立变体。

- [ ] Default 默认、Hover 悬停、Pressed 按下。
- [ ] Focused 键盘聚焦、Disabled 禁用。
- [ ] Selected 选中、Selected Hover 选中并悬停。
- [ ] Expanded 展开、Checked 勾选、Indeterminate 半选。

## 五、文件管理器业务组件

对应 [FileExplorer 组件目录](../../packages/file-explorer/src/components/)。完整画面使用这些组件的实例搭建，文字和图标通过组件属性替换。

### 5.1 导航区域

| 组件 | 属性及变体 |
| --- | --- |
| `Explorer/NavigationBar` | 正常、窄窗口 |
| `Explorer/NavigationActions` | 后退、前进、上一级、刷新及各自可用状态 |
| `Explorer/AddressBar` | 面包屑、编辑、错误 |
| `Explorer/AddressDropdown` | 已加载、加载中、空目录、加载失败 |
| `Explorer/SearchBox` | 空、聚焦、有内容、禁用 |

### 5.2 命令栏

| 组件 | 属性及变体 |
| --- | --- |
| `Explorer/CommandBar` | 完整、部分折叠、高度折叠 |
| `Explorer/CommandAction` | 图标按钮、文字按钮、下拉按钮 |
| `Explorer/NewMenu` | 文件夹、文本文档 |
| `Explorer/SortMenu` | 四种排序字段、两个排序方向 |
| `Explorer/ViewMenu` | 详细信息、大图标 |
| `Explorer/OverflowMenu` | 根据可用宽度展示隐藏命令 |

命令栏随选区变化。下表假设数据源支持相应操作且用户具备权限。粘贴还需要有效的剪贴板内容和可写的目标目录。

| 操作 | 未选择 | 单选 | 多选 |
| --- | --- | --- | --- |
| 新建 | 可用 | 可用 | 可用 |
| 剪切、复制 | 禁用 | 可用 | 可用 |
| 粘贴 | 取决于剪贴板 | 取决于剪贴板 | 取决于剪贴板 |
| 重命名 | 禁用 | 可用 | 禁用 |
| 删除 | 禁用 | 可用 | 可用 |
| 排序、查看 | 可用 | 可用 | 可用 |

### 5.3 侧边栏

| 组件 | 属性及变体 |
| --- | --- |
| `Explorer/Sidebar` | 默认宽度、自定义宽度 |
| `Explorer/TreeNode` | 根目录、文件夹、叶子节点 |
| `Explorer/TreeChevron` | 展开、折叠、隐藏 |
| `Explorer/TreeLoading` | 子目录加载中 |
| `Explorer/SidebarSplitter` | 默认、悬停、拖动 |

目录树节点应能分别控制层级缩进、展开或折叠、当前目录、选中时的焦点状态、文件夹图标替换及常规和紧凑密度。

### 5.4 详细信息视图

| 组件 | 属性及变体 |
| --- | --- |
| `Explorer/DetailsView` | 正常、空目录、无搜索结果 |
| `Explorer/DetailsHeader` | 默认、部分选中、全选 |
| `Explorer/ColumnHeader` | 未排序、递增、递减 |
| `Explorer/FileRow` | 文件、文件夹及交互状态 |
| `Explorer/FileNameCell` | 正常、剪切、重命名 |
| `Explorer/MetadataCell` | 修改日期、类型、大小 |
| `Explorer/InlineRename` | 正常、校验错误 |

### 5.5 大图标视图

| 组件 | 属性及变体 |
| --- | --- |
| `Explorer/LargeIconsView` | 正常、空目录、无搜索结果 |
| `Explorer/FileTile` | 文件、文件夹及交互状态 |
| `Explorer/TileLabel` | 单行、多行、重命名 |
| `Explorer/SelectionCheckbox` | 隐藏、显示、勾选 |

建议把 `FileRow` 和 `FileTile` 放在同一张状态对照表中。选中、悬停、键盘焦点和失焦应能分别表达。

| 状态 | 详细信息 | 大图标 |
| --- | :---: | :---: |
| 默认 | ✓ | ✓ |
| 悬停 | ✓ | ✓ |
| 选中 | ✓ | ✓ |
| 选中并悬停 | ✓ | ✓ |
| 失焦选中 | ✓ | ✓ |
| 键盘焦点 | ✓ | ✓ |
| 选中并具有键盘焦点 | ✓ | ✓ |
| 重命名 | ✓ | ✓ |
| 重命名错误 | ✓ | ✓ |
| 剪切淡化 | ✓ | ✓ |
| 框选过程中选中 | ✓ | ✓ |

### 5.6 反馈与业务浮层

| 组件 | 属性及变体 |
| --- | --- |
| `Explorer/Marquee` | 框选矩形 |
| `Explorer/ContextMenu` | 文件、文件夹、多选、空白 |
| `Explorer/DeleteDialog` | 文件、文件夹、多项 |
| `Explorer/ConflictDialog` | 复制、移动、单个冲突、多个冲突 |
| `Explorer/ConflictAction` | 替换、跳过、保留两者 |
| `Explorer/EmptyState` | 空目录、搜索无结果 |
| `Explorer/LoadingState` | 加载目录、正在搜索 |
| `Explorer/ErrorState` | 目录失败、重试 |

### 5.7 状态栏

| 组件 | 属性及变体 |
| --- | --- |
| `Explorer/StatusBar` | 默认、单选、多选、加载中、搜索中 |
| `Explorer/ItemCount` | 项目总数 |
| `Explorer/SelectionSummary` | 选中数量、纯文件选区的总大小 |
| `Explorer/ViewSwitcher` | 详细信息、大图标 |

## 六、Figma Variables 与主题 Token

通用变量来自 [theme.css](../../packages/ui/src/styles/theme.css)，文件管理器专用变量来自 [explorer.css](../../packages/file-explorer/src/styles/explorer.css)。建议用别名把语义色关联到基础色，再将组件绑定到语义变量。这样更换主题时，可以保留选中和聚焦等交互状态。

### 6.1 变量集合

| Collection | Modes | 用途 |
| --- | --- | --- |
| 01 Primitives | Default | 基础颜色、透明度、基础数值 |
| 02 Semantic | Light / Dark | 通用语义颜色 |
| 03 Explorer Colors | Light / Dark | 文件管理器专用颜色 |
| 04 Dimensions | Default | 控件尺寸、间距、圆角 |
| 05 Density | Normal / Compact | 布局密度 |
| 06 Material | Mica / Solid | 材质相关颜色与配置 |
| 07 Prototype | Default | 原型交互状态 |

### 6.2 主题颜色变量

| Figma Variable | 对应 CSS |
| --- | --- |
| `Background/Canvas` | `--we-bg-canvas` |
| `Background/CanvasSecondary` | `--we-bg-canvas-secondary` |
| `Background/Layer` | `--we-bg-layer` |
| `Background/Elevated` | `--we-bg-elevated` |
| `Background/Card` | `--we-bg-card` |
| `Background/Content` | `--we-bg-content` |
| `Background/Chrome` | `--we-bg-chrome` |
| `Background/Flyout` | `--we-bg-flyout` |
| `Background/Smoke` | `--we-bg-smoke` |
| `Text/Primary` | `--we-text-primary` |
| `Text/Secondary` | `--we-text-secondary` |
| `Text/Tertiary` | `--we-text-tertiary` |
| `Text/Disabled` | `--we-text-disabled` |
| `Text/OnAccent` | `--we-text-on-accent` |
| `Text/OnAccentSecondary` | `--we-text-on-accent-secondary` |
| `Text/OnAccentDisabled` | `--we-text-on-accent-disabled` |
| `Control/Default` | `--we-control-bg` |
| `Control/Hover` | `--we-control-hover` |
| `Control/Pressed` | `--we-control-active` |
| `Control/Disabled` | `--we-control-disabled` |
| `Control/Strong` | `--we-control-strong` |
| `Control/StrongDisabled` | `--we-control-strong-disabled` |
| `Control/AltSecondary` | `--we-control-alt-secondary` |
| `Control/AltTertiary` | `--we-control-alt-tertiary` |
| `Control/AltQuarternary` | `--we-control-alt-quarternary` |
| `Subtle/Hover` | `--we-subtle-hover` |
| `Subtle/Pressed` | `--we-subtle-active` |
| `Accent/Default` | `--we-accent` |
| `Accent/Hover` | `--we-accent-hover` |
| `Accent/Pressed` | `--we-accent-active` |
| `Accent/Disabled` | `--we-accent-disabled` |
| `Accent/Text` | `--we-accent-text` |
| `Border/Control` | `--we-border-control` |
| `Border/ControlStrong` | `--we-border-control-strong` |
| `Border/ElevationTop` | `--we-border-elevation-top` |
| `Border/ElevationBottom` | `--we-border-elevation-bottom` |
| `Border/Strong` | `--we-border-strong` |
| `Border/StrongDisabled` | `--we-border-strong-disabled` |
| `Border/Card` | `--we-border-card` |
| `Border/Divider` | `--we-border-divider` |
| `Border/Flyout` | `--we-border-flyout` |
| `Border/Subtle` | `--we-border-subtle` |
| `Focus/Outer` | `--we-focus-outer` |
| `Focus/Inner` | `--we-focus-inner` |
| `Status/Success` | `--we-status-success` |
| `Status/SuccessBg` | `--we-status-success-bg` |
| `Status/Caution` | `--we-status-caution` |
| `Status/CautionBg` | `--we-status-caution-bg` |
| `Status/Critical` | `--we-status-critical` |
| `Status/CriticalBg` | `--we-status-critical-bg` |
| `Status/Neutral` | `--we-status-neutral` |
| `Status/NeutralBg` | `--we-status-neutral-bg` |
| `Status/Attention` | `--we-status-attention` |
| `Status/AttentionBg` | `--we-status-attention-bg` |
| `Item/Selected` | `--we-item-selected` |
| `Item/SelectedHover` | `--we-item-selected-hover` |
| `Item/SelectedBorder` | `--we-item-selected-border` |
| `Marquee/Bg` | `--we-marquee-bg` |
| `Marquee/Border` | `--we-marquee-border` |

Status 组包括成功、警告、错误、中性、信息五类前景色和背景色。通用控件的选中状态使用 Item 组，文件列表和网格使用下一节的专用颜色。

### 6.3 文件管理器专用颜色

| Token | 浅色 | 深色 |
| --- | --- | --- |
| Accent | `#005FB8` | `#60CDFF` |
| CommandBar 背景 | `#FFFFFF` | `#191919` |
| Sidebar 背景 | `#FFFFFF` | `#191919` |
| StatusBar 背景 | `#FFFFFF` | `#1C1C1C` |
| 文件悬停 | `#E5F3FF` | 白色 6% |
| 文件选中 | `#CCE8FF` | 白色 12% |
| 文件选中并悬停 | `#BCE0FF` | 白色 16% |
| 选中边框 | `#99D1FF` | 白色 22% |
| 键盘焦点边框 | `#000000` | 白色 85% |
| 失焦选中 | `#D9D9D9` | 白色 8% |
| 失焦选中边框 | `#949494` | 白色 16% |

源码中的深色失焦选中颜色目前采用回退值。设计稿建议沿用组件实际表现。

### 6.4 尺寸与布局变量

| Token | 当前尺寸 |
| --- | ---: |
| 控件圆角 | 4px |
| 浮层圆角 | 8px |
| 标准按钮高度 | 32px |
| 输入框高度 | 32px |
| 输入框焦点底线 | 2px |
| 导航栏高度 | 49px |
| 地址栏高度 | 32px |
| 面包屑项高度 | 24px |
| 搜索框参考宽度 | 306px |
| 窄窗口搜索框参考宽度 | 132px |
| 命令栏高度 | 46px |
| 命令栏图标按钮宽度 | 40px |
| 命令栏文字按钮宽度 | 85px |
| 侧栏默认宽度 | 154px |
| 目录层级缩进 | 8px |
| 详细信息表头高度 | 27px |
| 名称列宽 | 272px |
| 修改日期列宽 | 144px |
| 类型列宽 | 120px |
| 大小列宽 | 80px |
| 大图标单元格 | 105 × 118px |
| 大图标横向起点间距 | 110px |
| 大图标纵向起点间距 | 119px |
| 状态栏高度 | 26px |
| 下拉菜单项高度 | 28px |
| 右键菜单项高度 | 32px |
| 右键快捷操作栏高度 | 60px |
| 重命名输入框高度 | 21px |
| 框选边框 | 1px |

密度切换时使用以下四项变量。

| Token | Normal 常规 | Compact 紧凑 |
| --- | ---: | ---: |
| 目录树行高 | 32px | 24px |
| 目录树图标左侧位置 | 32px | 24px |
| 详细信息行距 | 28px | 21px |
| 详细信息行边界高度 | 24px | 22px |

### 6.5 Typography 文字样式

| Text Style | 字号 | 建议用途 |
| --- | ---: | --- |
| Caption | 12px | 辅助信息 |
| Body Compact | 13px | 默认界面文字 |
| Body | 14px | 正文 |
| Body Large | 18px | 重要内容 |
| Subtitle | 20px | 对话框及区域标题 |
| Title | 28px | 展示页标题 |

沿用项目的 Segoe UI Variable、Segoe UI、Microsoft YaHei UI 和系统字体栈。制作时核对 Figma 可用字体和中文显示效果，尤其是文件名换行和列宽。

### 6.6 Effects 与材质样式

渐变材质、模糊和多层阴影建议通过 Paint Styles、Effect Styles 和组件变体管理。

- [ ] `Shadow/Tooltip`、`Shadow/Card`、`Shadow/Flyout`、`Shadow/Dialog`。
- [ ] `Material/Mica Light`、`Material/Mica Dark`。
- [ ] `Material/Solid Light`、`Material/Solid Dark`。
- [ ] `Material/Acrylic Flyout`、`Elevation/Control`。

### 6.7 动效规范

| Token | 时长 |
| --- | ---: |
| Fast | 120ms |
| Normal | 167ms |
| Slow | 250ms |

保留 Standard、Accelerate、Decelerate 三种缓动定义，用于原型中适用的过渡。

## 七、图标资产清单

建议在 Icons 页面建立可通过 Instance Swap 替换的图标组件。

### 文件图标

- [ ] 收录 [项目图标目录](../../packages/ui/src/icons/) 内的 26 个本地 SVG，沿用 `FileIcon` 的类型映射。
- [ ] 普通文件夹与特殊目录图标。
- [ ] 文档、表格、演示文稿、PDF 等文件类型。
- [ ] 图片、视频、音频、压缩包。
- [ ] 代码文件、文本文件、未知类型文件。

### 操作图标

按组件实际使用的 `@fluentui/react-icons` 整理。

| 分组 | 图标 |
| --- | --- |
| 导航 | 后退、前进、上一级、刷新 |
| 地址栏 | 箭头、省略号、清空 |
| 文件操作 | 新建、剪切、复制、粘贴、重命名、删除 |
| 视图 | 详细信息、大图标 |
| 排序 | 排序、递增、递减 |
| 搜索 | 搜索、关闭、清空 |
| 菜单 | 更多、展开、勾选 |
| 状态 | 信息、成功、警告、错误 |

## 八、明暗主题与布局展示矩阵

建议以 1280px 宽的常规布局为默认画面，补充 700px 窄窗口基准。业务组件绑定主题变量，主要场景另做浅深色并排对照。下表的 ✓ 表示建议覆盖的场景。已抽查的画面见第十三节。

| 展示场景 | Light | Dark |
| --- | :---: | :---: |
| 详细信息默认态 | ✓ | ✓ |
| 大图标默认态 | ✓ | ✓ |
| 单选、多选 | ✓ | ✓ |
| 框选 | ✓ | ✓ |
| 地址栏编辑 | ✓ | ✓ |
| 下拉菜单 | ✓ | ✓ |
| 右键菜单与子菜单 | ✓ | ✓ |
| 原地重命名 | ✓ | ✓ |
| 冲突处理弹窗 | ✓ | ✓ |
| 删除确认弹窗 | ✓ | ✓ |
| 搜索结果 | ✓ | ✓ |
| 空状态 | ✓ | ✓ |
| 错误与反馈 | ✓ | ✓ |
| 窄窗口 | ✓ | ✓ |
| 紧凑模式 | ✓ | ✓ |
| Solid 材质 | ✓ | ✓ |

## 九、窗口外壳与多标签页（待确认）

[Playground 演示页](../../apps/playground/src/pages/ExplorerPage.tsx) 使用 [WinWindowFrame](../../packages/ui/src/components/win11/win-window-frame/WinWindowFrame.tsx) 包裹 FileExplorer。以下能力由 UI Kit 和 Playground 共同提供。建议纳入展示，让观众能从完整的桌面窗口开始体验。

| 已实现的场景 | 建议展示内容 |
| --- | --- |
| 窗口标题栏 | 标题栏布局与窗口控制按钮 |
| 标签页 | 当前标签及其他标签 |
| 新建标签页 | 新标签进入预设目录 |
| 切换标签页 | 切换当前浏览内容 |
| 关闭标签页 | 关闭后更新标签栏 |
| 窗口最小化 | 收起到任务栏 |
| 最大化与还原 | 窗口尺寸和控制按钮变化 |
| 拖动窗口 | 拖动标题栏改变位置 |
| 调整窗口尺寸 | 拉伸窗口并观察内容适配 |
| 任务栏恢复窗口 | 点击任务栏按钮恢复 |
| 多标签独立浏览 | 切换后保留各自的浏览状态 |

## 十、当前功能范围边界

以下能力暂不作为已实现功能展示。普通文件的打开结果由宿主决定，演示流程可在触发回调时结束。

| 功能 | 当前情况 |
| --- | --- |
| 文件预览器 | 普通文件打开交给宿主 `onOpenFile` |
| 文件属性面板 | 未发现内置业务界面 |
| 文件拖放移动 | 当前支持拖动框选、剪切和粘贴 |
| 回收站与恢复 | 当前提供永久删除 |
| 撤销与重做 | 未发现对应操作入口 |
| 文件上传与下载 | 未发现内置操作入口 |
| 文件传输进度窗口 | 未发现对应业务组件 |
| 中图标、小图标、平铺等视图 | 当前支持详细信息和大图标 |
| 列宽自由拖动、列管理 | 当前为四列固定布局 |
| 文件缩略图预览 | 当前使用文件类型图标 |
| 收藏、快速访问、最近使用 | 当前侧栏采用实际目录树 |

## 十一、预计设计稿规模

以下估算用于安排制作工作。组件嵌套、变量复用和原型组织方式都会影响实际数量。

| 交付内容 | 预计规模 |
| --- | ---: |
| Figma Pages | 10 页 |
| 完整业务场景 | 约 70 个，清单共 71 项 |
| 重点浅深色对照画面 | 30～40 个 |
| 基础及业务组件 | 50～70 个 |
| 组件变体 | 200～350 个 |
| Variables | 150～220 个 |
| 文件图标 | 26 个 |
| 操作图标 | 按实际引用整理 |
| Text / Paint / Effect Styles | 20～30 个 |
| 可点击演示流程 | 10 条 |

## 十二、设计方向与待确认事项

功能范围已确定为现有组件能力。以下是推荐的制作方案，供项目负责人确认。

| 确认项 | 推荐方案 |
| --- | --- |
| 功能范围（已确认） | 当前已经实现的功能 |
| 视觉风格 | 忠实还原当前项目组件的实际视觉 |
| 窗口外壳 | 包含 Playground 的窗口和多标签页 |
| 设计语言 | 简体中文 |
| 默认尺寸 | 1280px 宽，补充 700px 窄窗口 |
| 主题 | Light + Dark |
| 材质 | Mica + Solid |
| 密度 | Normal + Compact |
| 组件结构 | 原生 Figma Components、Variants、Auto Layout |
| 主题管理 | Variables、Modes、Styles |
| 交互原型 | 10 条核心演示流程 |
| 展示形式 | 产品展示页、完整 UI 稿、可点击原型和组件库 |
| 演示数据 | 沿用现有 Playground 中文数据 |

### 展示风格选项

- **方案 A · 产品设计交付稿**。以完整界面、组件规范、状态矩阵和交互说明为主，适合开发交付与团队评审。
- **方案 B · 产品作品集展示稿**。重点展示封面、桌面场景、功能特写、主题对照和交互演示，适合对外展示。
- **方案 C · 两者结合（推荐）**。前面安排可直接演示的产品作品集，后面提供可编辑、可复用的设计系统和交互原型。建议配合第九节的窗口外壳和多标签页。

### Gemini 制作时的源码索引

以下链接以仓库中的本文位置为基准。单独传递本文时，可按链接中的 `packages/`、`apps/` 和 `docs/` 路径在仓库里查找。

| 需要核对的内容 | 仓库入口 |
| --- | --- |
| 组件参数、主题、材质、密度和视图 | [FileExplorer 入口](../../packages/file-explorer/src/index.tsx) |
| 布局和各区域组合 | [ExplorerLayout](../../packages/file-explorer/src/components/ExplorerLayout.tsx) |
| 导航、地址栏和搜索 | [navigation](../../packages/file-explorer/src/components/navigation/) |
| 目录树、命令栏和状态栏 | [sidebar](../../packages/file-explorer/src/components/sidebar/)、[command-bar](../../packages/file-explorer/src/components/command-bar/)、[status-bar](../../packages/file-explorer/src/components/status-bar/) |
| 视图、选择、重命名和右键菜单 | [content](../../packages/file-explorer/src/components/content/) |
| 删除和冲突弹窗、操作反馈 | [dialogs](../../packages/file-explorer/src/components/dialogs/)、[ExplorerOperationsContext](../../packages/file-explorer/src/context/ExplorerOperationsContext.tsx) |
| 快捷键、框选、慢速单击改名和侧栏调整 | [hooks](../../packages/file-explorer/src/hooks/) |
| 界面截图与尺寸参考 | [docs/measurements](../measurements/) |

<a id="visual-check"></a>

## 十三、Figma 与 Playground 视觉对照（2026-12-16）

**优先核对大图标、详细信息列和窄窗口。** 大图标比运行时小 24 px，详细信息选区宽 40 px，700 px 窗口还提前隐藏了三项命令。替换字体无法解决这些布局差异。本次只记录差异，未改画布或组件。

### 13.1 对照范围与复测方法

- 在 [09 · Themes & Layout](https://www.figma.com/design/JaXTz6NBNpm3w3I4KEI2nA/Win-Explorer?node-id=1-10) 读取原生图层并导出 1 倍截图。对照浅深色的 A01、A02、C02、Solid，以及浅色 A09、D01、E15，共 11 对。另测 A10 的紧凑布局。其余状态未逐帧比较。
- 用 `pnpm -r build` 构建当前代码，打开 Playground 的 `#/explorer`。本机为 macOS、Chromium、设备像素比 1。视口为 1440 × 851 或 756 × 888，得到 1280 × 720 或 700 × 720 的文件管理器窗口。测量前把指针移出窗口，等动画结束。
- 以下均为 px，坐标从窗口外框左上角算起。网页读取实际布局和计算样式，颜色取自截图。先核对窗口起点，再看控件内部间距。两边的标签数、文件顺序和修改时间不同，因此不把整图像素差当作还原率。
- 运行时以 [ExplorerPage](../../apps/playground/src/pages/ExplorerPage.tsx)、[演示数据](../../apps/playground/src/fixtures/win11DemoSeed.ts) 和 [主题样式](../../packages/ui/src/styles/theme.css) 为准。第六节列的是交接参考值，可能与当前运行尺寸不同。

### 13.2 字体、字号与文字位置

| 位置 | Figma | Playground | 影响 |
| --- | --- | --- | --- |
| 字体 | Noto Sans SC | Segoe UI Variable、Segoe UI、Microsoft YaHei UI，随后回退到系统字体 | 本机三组样本文字的字宽与 `system-ui` 相同。不能把本次网页截图当作 Windows 原生字体样本 |
| 当前标签 | 13 | 12 | “此电脑”宽 39 / 36 |
| 地址栏路径 | 13 | 14 | “此电脑”起点 x=264 / 241。原稿还多了首尾箭头 |
| 搜索、新建、排序、查看 | 13 | 12.5 | 原稿文字略大 |
| 目录树、文件名 | 13，文件名文本层高 16 | 13，行高 18 | “架构评审纪要.docx”宽约 111 / 111.25，字号相同也要核对垂直位置 |
| 表头、网格标签、状态栏 | 13 | 12 | 网格标签可用宽度为 97 / 95，长文件名换行位置不同 |
| 删除确认标题、正文 | 20、14 | 18、13 | 原稿标题和正文更大，按钮位置也不同 |

### 13.3 图标、尺寸和间距

| 位置 | Figma | Playground | 核对结果 |
| --- | --- | --- | --- |
| [A01 标签栏](https://www.figma.com/design/JaXTz6NBNpm3w3I4KEI2nA/Win-Explorer?node-id=1-32537) | 高 38，当前标签可见宽 248，另有“图片” | 外框内侧从 y=1 开始，高 40，单标签槽宽 240 | 初始只打开“此电脑”，不显示标签关闭按钮。原稿的双标签可另作示例 |
| 根目录图标 | 标签、路径、树使用显示器图标 18 | 三处均为驱动器图标 16 | 图形和尺寸都不同。目录树根节点原稿箭头向右，网页展开时向下 |
| 导航栏 | y=38，高 49，四个图标 18 | y=41，高 49，图标 14 | 整栏相差 3，按钮中心距均为 48 |
| 地址栏、搜索框 | 宽 752、306，高 32 | 宽 750.61、305.39，高 32 | 两框间距均为 8。搜索图标 16 / 14 |
| 命令栏 | y=87，高 46，剪切图标 x=124，排序图标 x=376 | y=90，高 46，对应 x=113、360 | 剪切至删除均为 18 / 16，新建图标均为 16。原稿在新建后多一条分隔线 |
| 导航窗格 | y=133，154 × 561，根行 x=4、宽 146 | y=137，154 × 556，根行 x=1、宽 153 | 树行距均为 32，根文字 x=60 / 55。网页在命令栏后另占 1 像素分隔线 |
| 表头 | 高 27，三条列线 x=463、607、727 | 高 27，后三列起点 x=427、571、691 | 原稿日期、类型左移约 36 才能对齐。网页把全选框放在名称列内 |
| 列表文件 | 图标 18，首行图标 x=193，文件名 x=218 | 图标 16，首行图标 x=191，文件名 x=212 | 图文间距 7 / 5，行距均为 28 |
| [C02 单选](https://www.figma.com/design/JaXTz6NBNpm3w3I4KEI2nA/Win-Explorer?node-id=1-35883) | 选区 x=168，644 × 24 | x=169，604 × 28 | 按选中边框量取。相同 Word 文件在原稿第 3 行、网页第 4 行，不能直接比较纵坐标 |
| [A02 大图标](https://www.figma.com/design/JaXTz6NBNpm3w3I4KEI2nA/Win-Explorer?node-id=1-33953) | 图标 64，首行文字 y=217，纵向间距固定 119 | 图标 88，文字 y=240，前两行起点相差 137.38 | 单元宽度均为 105，横向间距均为 110。网页按换行增高，单行约 120.19，双行约 136.38 |
| 状态栏 | y=694，视图按钮组 x=1228，图标 16 | y=693，按钮组 x=1223，图标 14 | 两边高度均为 26，两个按钮均为 26 × 26 |
| [A09 窄窗口](https://www.figma.com/design/JaXTz6NBNpm3w3I4KEI2nA/Win-Explorer?node-id=1-44581) | 地址栏宽 346，重命名、删除、查看收入更多菜单 | 地址栏宽 344，三项仍显示，更多禁用 | 搜索框均宽 132。不能把 700 px 当作命令栏折叠条件 |
| A10 紧凑 | 树行距 24，列表行距 21，根图标相对窗格 x=36 | 在 `#/compare` 点“紧凑”，未缩放布局值分别为 24、21、24 | 行距相同。原稿根图标仍沿用常规位置，网页向左移 8 |
| [D01 新建菜单](https://www.figma.com/design/JaXTz6NBNpm3w3I4KEI2nA/Win-Explorer?node-id=1-38909) | x=8，y=128，216 × 68，彩色文件图标 20 | x=8，y=133，168 × 68，操作图标 16 | 菜单项均高 28。原稿宽 48，起点高 5 |
| [E15 批量删除](https://www.figma.com/design/JaXTz6NBNpm3w3I4KEI2nA/Win-Explorer?node-id=1-41973) | 456 × 210，两个按钮均宽 100 | 440 × 161，删除、取消按钮宽 45、47 | 在“文档”勾选 PDF 和 Word 后点删除。原稿高 49，按钮均高 32。网页在正文强调永久删除 |

### 13.4 明暗主题与材质

下表每格先列浅色，再列深色。Mica 是渐变效果，单个采样点只代表该位置。查看 [A01 深色](https://www.figma.com/design/JaXTz6NBNpm3w3I4KEI2nA/Win-Explorer?node-id=1-33245) 时，可以先看标签栏中部，再对照下方纯色区域。

| 取样位置 | Figma 浅色 / 深色 | Playground 浅色 / 深色 | 结果 |
| --- | --- | --- | --- |
| Mica 标签栏 (740, 20) | #DDE4F0 / #202633 | #E4E9F2 / #111626 | 原稿纯色，网页横向渐变 |
| Mica 导航栏 (735, 42) | #EFF4F9 / #202020 | #EFF4F9 / #1D2028 | 网页纵向渐变，深色偏蓝 |
| Mica 地址框 (759, 64) | #FAFCFD / #2D2D2D | #FBFCFD / #2B2D33 | 背景合成后有差别 |
| Solid 标签栏 (740, 20) | #F3F3F3 / #202020 | #EEEEEE / #1C1C1C | 网页标签栏比导航栏深 |
| Solid 导航栏 (735, 42) | #F3F3F3 / #202020 | #F3F3F3 / #202020 | 一致 |
| 命令栏、侧栏、列表空白 | #FFFFFF / #191919 | #FFFFFF / #191919 | 一致 |
| 状态栏 (350, 704) | #FFFFFF / #1C1C1C | #FFFFFF / #1C1C1C | 一致 |
| 根目录当前行 (112, 159) | #E5EFF7 / #2E2E2E | #D9D9D9 / #2B2B2B | 初始高亮状态不同，先核对焦点和选中态 |
| Word 单选填充 | #CCE8FF / #353535 | #CCE8FF / #353535 | 一致。两侧分别取 (368, 230) 和 (368, 262) |
| Word 单选边框 | #99D1FF / #616161 | #99D1FF / #616161 | 一致，差异在选区大小 |

### 13.5 字体下载和使用条件

- **Segoe UI Variable** 有[微软设计资源入口](https://learn.microsoft.com/en-us/windows/apps/design/downloads/)和[官方 ZIP](https://aka.ms/SegoeUIVariable)。已检查包内的 `SegoeUI-VF.ttf`、静态字重和 `EULA.txt`。许可限于设计、开发和测试运行在微软平台上的程序，不授予向第三方分发或再许可的权利。[微软字体许可 FAQ](https://learn.microsoft.com/en-us/typography/fonts/font-faq) 还说明了非 Windows 平台的限制。不要据此推断可以在 Mac 上通用安装、向 Figma 上传或随 Web 包分发。
- **Segoe UI 和 Microsoft YaHei UI** 在 [Windows 11 字体清单](https://learn.microsoft.com/en-us/typography/fonts/windows_11_font_list) 中。[Segoe UI](https://learn.microsoft.com/en-us/typography/font-list/segoe-ui) 和[微软雅黑](https://learn.microsoft.com/en-us/typography/font-list/microsoft-yahei) 的官方页面未提供通用独立免费下载。建议在已授权的 Windows 11 环境中复核中英文混排。只装 Segoe UI Variable 不能还原中文。
- **Figma** 桌面端能读取本机已安装的字体，浏览器端需安装字体服务。要让远程 MCP 使用上传字体，Figma 要求确认有权上传并允许平台保存和使用。详见 [Figma 字体说明](https://help.figma.com/hc/en-us/articles/360039956894-Add-a-font-to-Figma)。本次未安装或上传字体。
