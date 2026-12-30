# 文件管理产品稿的整理方案

这份文档说明如何在保留产品视觉和业务流程的前提下，整理主题变量、组件和业务画板。默认主界面和其余 36 个业务画板均已整理。

## 评审入口

- [Win Explorer 参考稿](https://www.figma.com/design/JaXTz6NBNpm3w3I4KEI2nA/) 提供页面分类、变量分层和组件拆分的参考。
- [产品原稿](https://www.figma.com/design/oGv2YAHjeMNZKwwNMUTbBC/?node-id=2-5) 决定颜色、图标、文案、布局与交互。保留「文件管理」和「组件」两个原始页面及原有变量，直接用它们对照，无需另建归档副本。
- [A01 默认主界面](https://www.figma.com/design/oGv2YAHjeMNZKwwNMUTbBC/?node-id=2003-12779) 是首轮评审样板。画板尺寸为 1566 × 960，左侧栏宽 260，右侧依次为路径栏、操作栏、内容区和状态栏。

## 文件结构

| 页面 | 用途 | 当前范围 |
| --- | --- | --- |
| 00 Cover、01 Overview | 封面、场景索引和使用说明 | 后续按需增加 |
| [02 Foundations](https://www.figma.com/design/oGv2YAHjeMNZKwwNMUTbBC/?node-id=2003-13075) | 浅色主题、文字样式和尺寸表 | 已建立 |
| 03 Icons | 统一管理图标和图片资产 | 当前沿用产品素材 |
| [04 Components](https://www.figma.com/design/oGv2YAHjeMNZKwwNMUTbBC/?node-id=2003-12316) | 分裂按钮、搜索框、折叠标题和命令菜单 | 默认界面所需控件 |
| [05 Explorer Components](https://www.figma.com/design/oGv2YAHjeMNZKwwNMUTbBC/?node-id=2003-12317) | 磁盘、标签、文件项、侧栏、标题栏、路径栏、操作栏和状态栏 | 样板组件及四个业务组件分区 |
| 06 Screens | 用组件实例组合业务画板 | A 至 I 的 37 个基础画板及后续补充状态 |
| [07 Interaction](https://www.figma.com/design/oGv2YAHjeMNZKwwNMUTbBC/?node-id=2007-28856) | 交互目录和可点击原型 | 9 条流程、47 个状态 |

## 主题变量怎么用

首轮新增 57 个变量和 5 种文字样式。颜色按用途引用，尺寸按属性绑定。外部库仍管理原稿及部分沿用的图标，产品样板单独维护界面主题。WebApp Pro 保留原渐变。变量的 WEB 名称采用 `--product-*`，仅用于设计交接，仓库尚未实现这些 CSS 变量。

| 集合 | 数量 | 使用方式 |
| --- | ---: | --- |
| 01 Primitives | 17 | 存放基础色和透明度。改变基础色前先检查哪些语义变量引用它 |
| 02 Semantic | 12 | 按底板、文字、描边、图标、强调色和悬浮状态选色 |
| 03 Explorer Colors | 9 | 区分磁盘标题、容量、选中背景和五种标签颜色 |
| 04 Dimensions | 19 | 统一间距、圆角、控件尺寸和侧栏宽度 |

例如，只想调整磁盘进度条时，在 `03 Explorer Colors` 中将 `Drive/Progress` 指向需要的基础色。它目前通过 `Accent/Default` 引用 `Blue/500`。磁盘标题单独引用 `Drive/Title`，因此不会随进度条一起变化。色卡实际填充会跟随变量变化，旁边的色值文字和尺寸表需要手动更新。

A01 和业务组件使用 HarmonyOS Sans SC。Caption 为 10 px，Body、Current、Action 为 12 px，Label 为 14 px。Current 用 Medium，Action 用 SemiBold。其他画板根据原稿的字号、字重、行高和字距分别绑定 Product 下的样式。自动行高和固定行高分开管理，等宽内容保留 Geist Mono。

## 组件与验收

基础控件负责外观和通用操作。业务组件组合基础控件，屏幕通过实例设置具体文案。新增组件优先使用自动布局，数量、名称等易变内容通过属性设置。图标优先复用原有实例。只对原稿有依据的状态建立变体。

例如，修改第二个文件夹时，选中 A01 内容区对应的 FileItem 实例，修改「文件名」。文字在 60 px 内换行，文件项随行数增高。检查相邻图标是否仍然顶端对齐。当前样板只展示一行文件，长列表和窗口缩放留到布局场景验证。

首轮已检查四个新增页面的截图。A01 包含 67 个实例（含嵌套图标），35 个文本节点均绑定文字样式和填充变量。原稿中的文本均能在样板中找到，未发现文字超出父容器。原稿只展示 5 个文件项，状态栏仍写着「10 个项目文件」，样板沿用原文。评审时重点确认字体差异、控件间距和选中状态。

## 业务画板索引

各分区按原稿顺序排列。侧边栏文件列表方案和说明放在 A01 旁，未计入画板数量。

| 分区 | 画板数 |
| --- | ---: |
| [A · 基础](https://www.figma.com/design/oGv2YAHjeMNZKwwNMUTbBC/?node-id=2004-15424) | 7 |
| [B · 布局](https://www.figma.com/design/oGv2YAHjeMNZKwwNMUTbBC/?node-id=2004-15429) | 6 |
| [C · 新建文件](https://www.figma.com/design/oGv2YAHjeMNZKwwNMUTbBC/?node-id=2004-15430) | 2 |
| [D · 文件搜索](https://www.figma.com/design/oGv2YAHjeMNZKwwNMUTbBC/?node-id=2004-15431) | 2 |
| [E · 右键快捷操作+文件移动&复制](https://www.figma.com/design/oGv2YAHjeMNZKwwNMUTbBC/?node-id=2004-15432) | 6 |
| [F · 文件属性设置](https://www.figma.com/design/oGv2YAHjeMNZKwwNMUTbBC/?node-id=2004-15433) | 2 |
| [G · 传输列表：下载、上传、压缩](https://www.figma.com/design/oGv2YAHjeMNZKwwNMUTbBC/?node-id=2004-15434) | 8 |
| [H · 文件共享](https://www.figma.com/design/oGv2YAHjeMNZKwwNMUTbBC/?node-id=2004-15435) | 2 |
| [I · 网页内嵌效果](https://www.figma.com/design/oGv2YAHjeMNZKwwNMUTbBC/?node-id=2004-15436) | 2 |

### 组件和状态如何复用

[业务组件页](https://www.figma.com/design/oGv2YAHjeMNZKwwNMUTbBC/?node-id=2004-36360) 按窗口与导航、操作与预览、菜单与文件操作、属性与传输分区。新增 37 个主组件，其中 28 个组成 9 个变体集。36 个新增画板共引用这些主组件 264 次。路径栏、操作组件、文件项等继续使用原稿实例。

例如，在 E 分区选择目标目录弹窗，通过「操作」属性切换「复制到」和「移动到」。两个状态分别取自产品画板，保留各自的标题、文案和按钮。06 Screens 保留静态画板，演示跳转集中在 07 Interaction。

[E02-A 标签管理选色浮层](https://www.figma.com/design/oGv2YAHjeMNZKwwNMUTbBC/?node-id=2123-29457) 是在 [E02 原稿](https://www.figma.com/design/oGv2YAHjeMNZKwwNMUTbBC/?node-id=2004-24404) 上补充的展开状态。标签管理主组件固定为 400 × 308 px，内部列表视口固定为 368 × 176 px（完整展示 5 行，超出按整行滚动不露半行），下方预留 24 px 报错与留白槽。点击取色桶时，色板右边缘对齐按钮，间距为 4 px。点击行首圆点时改为左对齐。浮层尺寸为 258 × 304 px，不再保留预设色块；顶部显示“选择颜色”标题与关闭按钮，中间是饱和度与明度面板、色相彩虹滑条、颜色预览、HEX 和 RGB 输入框，底部右对齐放置“取消”和“确定”按钮。调色盘覆盖在列表上方，弹窗和各行位置保持不变。

已有颜色和尺寸与产品变量匹配时，优先绑定背景、分隔线、圆角和间距。新组件使用自动布局容器，内部保留原有层叠、选中状态和特殊定位。外部图标沿用原库，业务文字统一绑定本地样式。

### 字体与复查结果

本机已安装[华为官方可变字体](https://developer.huawei.com/consumer/cn/design/resource/)。通过 Figma 桌面客户端绑定样式，字体文件未纳入仓库。06 Screens 中可见的 1952 个文字节点均已绑定样式。A01 的 35 个文本框逐一核对了内容、字号、字重、行高、宽高和整像素位置。15 个缩放徽标使用按实际尺寸制作的 Badge 组件，避免重复缩放文字。

逐层对照新增的 36 个画板，核对了 1916 个文本节点的内容、字体、字号和行高。忽略新增组件外框，以画板左上角为原点，按 0.1 px 精度检查位置和尺寸，允许 0.1 px 的舍入差。复核通过。按原尺寸抽查 6 组导出图时，个别边缘存在像素差异。

后续有明确需求时再扩展深色模式、05 Density、06 Material 和 07 Prototype。本轮未修改仓库实现、公开接口或里程碑状态。

## 交互演示

从[演示目录](https://www.figma.com/proto/oGv2YAHjeMNZKwwNMUTbBC/File?node-id=2007-28856&starting-point-node-id=2007%3A28856)选择场景。产品窗口下方提供步骤提示、上一步、下一步和返回目录。控制条仅用于演示，不属于产品界面。

- 浏览、地址栏和搜索演示进入目录、路径错误、关键词查询、等待结果、空结果与清空。
- 选择与删除演示悬停、单选、追加选择和删除确认。按 Esc 取消删除后仍保留已选项。
- 新建与重命名演示非法字符、重名和修正。复制冲突演示保留两者并自动编号。
- 布局与排序沿用产品菜单。框选与键盘演示拖动、Esc、方向键、Shift 连选和空格切换。
- 异常恢复演示网络中断后重试，以及搜索失败后返回目录。

文字输入、拖动范围和文件变更均为预设状态。原型只在对应步骤响应快捷键。已检查 226 条触发器记录，目录和所有状态之间均有往返路径。未逐条手动播放。
