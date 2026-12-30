# LUBAN 文件管理包规范（`@win-explorer/luban-explorer`）

这份文档说明独立产品版文件管理包 `packages/luban-explorer` 的仓库边界、样式隔离规则、数据与能力扩展协议，以及 P1～P3 的里程碑拆分。它对应 [PRODUCT-FIGMA.md](PRODUCT-FIGMA.md) 整理的产品设计稿，在动手写代码之前作为开发和评审的统一依据。

## 一、定位与仓库边界

`@win-explorer/luban-explorer` 用来实现 LUBAN 产品风格的文件管理器（对外主组件为 `<LubanFileExplorer />`），与高保真 Windows 11 风格包 `packages/file-explorer` 并列放在当前 Monorepo 中。

### 为什么单独建包，而不是改 `<FileExplorer />`？

产品设计稿和 Windows 11 原稿的差别不只是配色和圆角。它把顶部多标签页改成了单窗口标题栏或网页内嵌头，把左侧目录树换成了磁盘空间卡片和彩色标签栏，增加了右侧预览与详情面板、分栏视图，还包含传输列表、压缩解压、复制到/移动到、属性权限和文件共享等业务流程。如果把这些分支塞进 `packages/file-explorer`，两套界面的布局和状态会互相牵扯，后期改动很容易顾此失彼。

### 包依赖关系

新包严格保持单向依赖，和现有 Win11 包互不依赖：

```mermaid
flowchart TB
  subgraph Apps["演示与业务宿主"]
    PG["apps/playground"]
  end
  subgraph Feature["第 3 层：文件管理器组件包（并列，互不依赖）"]
    FE["@win-explorer/file-explorer<br/>Win11 文件管理器"]
    LE["@win-explorer/luban-explorer<br/>LUBAN 文件管理器"]
  end
  subgraph Base["共享底座"]
    CORE["@win-explorer/core<br/>纯 TS 与 Zustand 状态引擎"]
    UI["@win-explorer/ui<br/>1层: shadcn 底座(/shadcn)<br/>2层: win11/ 与 luban/(/luban) 同级"]
  end
  PG --> FE
  PG --> LE
  FE --> CORE
  FE --> UI
  LE --> CORE
  LE --> UI
```

依赖规则如下：

- **依赖 `@win-explorer/core`**：直接复用目录缓存、历史栈、搜索、排序、多选、剪贴板、文件增删改和错误模型。`packages/core` 不写入产品专有业务（如 WebApp Pro、传输队列、压缩、共享）。
- **三层架构完全对称（不额外建 npm 包）**：
  - **`packages/ui/src/components/luban/`** 与 `components/win11/` 同级并列，专放 LUBAN 风格通用控件与主题样式（`src/styles/luban/theme.css`、`tokens-theme.css`），通过独立子路径 **`@win-explorer/ui/luban`** 和 **`@win-explorer/ui/luban.css`** 导出，不动 `win11/` 一行代码。
  - **`packages/luban-explorer`** 与 `packages/file-explorer` 完全对称，只保留文件管理器自身的类型、状态、Hook 和功能组件，**只消费 `@win-explorer/core` 和 `@win-explorer/ui/luban`**，不直接引入 `@win-explorer/ui` 主入口、`@win-explorer/ui/shadcn` 或 `radix-ui`。
- **不引入 `packages/file-explorer`**：两个文件管理器包之间禁止互相 `import`，本次也不抽取公共中间层。
- **不修改 `reference/`**：只读参考目录约束继续生效。

### 计划目录结构

```text
packages/ui/                         # 公共 UI Kit（第 1 层底座 + 第 2 层双风格）
└── src/
    ├── luban.ts                     # @win-explorer/ui/luban 子路径出口
    ├── styles/
    │   ├── shadcn.css               # 第 1 层：shadcn 全量样式
    │   ├── win11/                   # 第 2 层：Win11 主题（theme.css + tokens-theme.css）
    │   └── luban/                   # 第 2 层：LUBAN 主题（theme.css + tokens-theme.css）
    └── components/
        ├── ui/                      # 第 1 层：只读 shadcn 底座（无风格，只管无障碍）
        ├── win11/                   # 第 2 层：Win11 风格封装（不动）
        └── luban/                   # 第 2 层：LUBAN 风格封装（与 win11/ 严格同级）
            ├── LubanPortalContext.tsx
            ├── LubanButton.tsx
            ├── LubanSplitButton.tsx
            ├── LubanInput.tsx
            ├── LubanColorPicker.tsx
            ├── LubanDropdownMenu.tsx
            ├── LubanContextMenu.tsx
            ├── LubanDialog.tsx
            ├── LubanCheckbox.tsx
            ├── LubanSwitch.tsx
            ├── LubanTooltip.tsx
            ├── LubanToast.tsx
            └── index.ts

packages/luban-explorer/             # 第 3 层：LUBAN 文件管理器（对称 packages/file-explorer）
├── package.json                     # 导出 .、./styles.css
├── tsconfig.json
├── tsup.config.ts
├── vitest.config.ts
├── scripts/
│   └── link-ui-styles.mjs           # 构建后在 dist/explorer.css 顶部引用 @win-explorer/ui/luban.css
└── src/
    ├── index.ts                     # 纯导出入口（只做 re-export）
    ├── LubanWindow.tsx              # 可选窗口外壳与标题栏
    ├── LubanFileExplorer.tsx        # 对外主组件装配入口
    ├── styles/
    │   └── explorer.css             # 业务包 le: 工具类与布局尺寸变量
    ├── types/                       # 按领域拆分的纯 TS 协议与类型
    │   ├── meta.ts                  # FileItem.meta 约定（LubanFileMeta、ACL、预览详情）
    │   ├── adapter.ts               # 可选能力扩展协议（LubanExplorerAdapter）
    │   ├── explorer.ts              # 视图模式、命令栏插槽与组件 Props
    │   └── index.ts
    ├── commands/                    # 命令表、行内改名与目标目录操作
    ├── errors/                      # 错误上报、去重与提示文案
    ├── context/                     # 按实例隔离的上下文
    ├── hooks/                       # 从 file-explorer 拷贝并按需调整的交互 Hook
    └── components/
        ├── ExplorerLayout.tsx
        ├── title-bar/               # 独立窗口标题栏（内嵌模式隐藏）
        ├── sidebar/                 # 磁盘空间卡片、彩色标签栏与折叠控制
        ├── navigation/              # 前进/后退/上一级/刷新、分段面包屑路径栏、搜索框
        ├── command-bar/             # 侧栏开关、新建分裂按钮、主业务按钮、编辑/排序/布局、预览开关
        ├── content/                 # 大/中/小图标、列表、详细信息与分栏视图
        ├── preview-pane/            # 右侧预览与详情面板
        ├── status-bar/              # 底部项目计数栏
        └── dialogs/                 # 删除确认、同名冲突与复制或移动的目标目录选择
```

### 从 `packages/file-explorer` 拷贝复用的交互逻辑

新包直接复制一份对应文件到 `src/context/` 与 `src/hooks/` 中独立维护，拷贝后按 LUBAN 版需求改写样式类名、提示文案和扩展点。具体清单如下：

| 类别 | 源路径（`packages/file-explorer/src/`） | 新包位置与用途 |
| :--- | :--- | :--- |
| 状态与操作上下文 | `context/FinderStoreContext.tsx`、`context/FinderProvider.tsx`、`context/ExplorerViewContext.tsx`、`context/ExplorerOperationsContext.tsx`、`context/ExplorerEventsContext.tsx` | 放到 `src/context/`，保持按实例隔离 `createFinderStore`，避免多实例状态串台 |
| 焦点与窗口活跃态 | `hooks/useExplorerActive.ts` | 放到 `src/hooks/`，让快捷键只在当前组件实例内生效 |
| 键盘导航与快捷键 | `hooks/useExplorerKeyboard.ts` | 放到 `src/hooks/`，处理方向键、Enter、Backspace、F2、Delete、Ctrl+A/C/X/V、Esc |
| 鼠标拖动框选 | `hooks/useMarqueeSelection.ts` | 放到 `src/hooks/`，支持空白处拖动框选与自动滚动 |
| 慢速二次单击重命名 | `hooks/useSlowRenameClick.ts` | 放到 `src/hooks/`，区分双击打开与慢速点选改名 |
| 侧栏宽度拖拽调整 | `hooks/useSidebarResize.ts` | 放到 `src/hooks/`，支持拖动调整侧栏宽度并在容器变窄时约束实际宽度 |
| 辅助计算与格式化 | `components/content/selectionHelpers.ts`、`components/content/formatters.ts` | 放到 `src/components/content/`，按产品稿的中文日期与大小格式微调 |

## 二、样式隔离与控件分层

### 1. 样式作用域与变量命名

- 所有 LUBAN 主题变量、语义映射、文字样式和局部基础重置放在 `packages/ui/src/styles/luban/`（`theme.css` + `tokens-theme.css`）中，与 `win11/` 同级并列，不修改 Win11 样式；`packages/luban-explorer/src/styles/explorer.css` 只保留文件管理器自身的布局样式并复用 `@win-explorer/ui/luban-tokens-theme.css`。
- 根容器使用独立类名 `.le-root`（搭配 `data-theme="luban-light"`，方便将来按需扩深色），**不关闭或覆盖宿主页面样式**。
- 工具类采用独立前缀 `le:` 引入 Tailwind v4 样式，省略全局 Preflight，避免与宿主或 `.we-root` 的 `we:` 类名互相干扰。
- 代码侧 CSS 变量统一命名为 **57 个 `--luban-*` 变量**，映射自 [PRODUCT-FIGMA.md](PRODUCT-FIGMA.md) 整理的设计稿变量（原稿交接名采用 `--product-*`），分为四组：
  - `01 Primitives`（17 个）：基础色与透明度。
  - `02 Semantic`（12 个）：底板、文字、描边、图标、强调色、悬浮与选中背景。
  - `03 Explorer Colors`（9 个）：磁盘标题、容量进度条、磁盘选中背景、五种彩色标签颜色。
  - `04 Dimensions`（19 个）：间距、圆角、控件高度、侧栏宽度（默认 260 px）。
- 文字样式对齐 `PRODUCT-FIGMA.md` 中的 5 组基础样式（`Caption` 10 px、`Body` 12 px、`Current` 12 px Medium、`Action` 12 px SemiBold、`Label` 14 px），字体栈优先使用本机 `HarmonyOS Sans SC`，未安装时回退到系统无衬线字体；仓库不随包分发受版权保护的字体文件。

### 2. 三层控件分工

1. **第 1 层：无障碍基础层（`packages/ui/src/components/ui/`，只读）**：负责键盘交互、焦点管理、菜单层级和弹窗遮罩等无障碍行为。
2. **第 2 层：LUBAN 风格封装层（`packages/ui/src/components/luban/`，与 `win11/` 同级）**：组合上述基础件并绑定 `--luban-*` 变量，通过 `@win-explorer/ui/luban` 与 `@win-explorer/ui/luban.css` 独立导出，不掺杂任何文件管理业务假设。
3. **第 3 层：文件管理器功能层（`packages/luban-explorer/src/components/`）**：负责磁盘卡片、标签导航、路径栏、操作命令栏、多种文件视图、右侧预览面板和弹窗，只消费 `@win-explorer/core` 与 `@win-explorer/ui/luban`。

> **提示**：弹出层（菜单、弹窗、提示）通过 `@win-explorer/ui/luban` 内的 Portal 容器挂到 `.le-root` 节点下（或由宿主传入指定容器），确保浮层始终能继承 `--luban-*` 变量，不会跑丢主题样式。

## 三、数据与能力扩展协议

核心原则是：**`packages/core` 保持纯粹，文件扩展属性走 `FileItem.meta`，产品级动作走新包定义的扩展协议。**

### 1. 文件扩展属性（`FileItem.meta`）

`FileItem` 的标准字段（`path`、`name`、`kind`、`size`、`modifiedAt`、`createdAt`、`mimeType`、`thumbnailUrl`、`permissions`、`hasChildren`、`etag`）继续沿用。产品界面需要的额外信息统一放在 `FileItem.meta` 中，建议字段如下：

```ts
/** LUBAN 版在 FileItem.meta 中读取的推荐扩展字段（全部可选） */
export interface LubanFileMeta {
  /** 是否为隐藏文件/文件夹；开启“显示隐藏文件”开关后才展示 */
  hidden?: boolean;
  /** 绑定在条目上的标签 ID 列表 */
  tagIds?: string[];
  /** 媒体或模型分辨率文本，例如 "512 × 2880" */
  resolution?: string;
  /** 目录内直接包含的子文件与子文件夹数量（用于属性常规面板） */
  childCounts?: { files: number; folders: number };
  /** 仅读属性标记（若未提供，可结合 FileItem.permissions.canWrite 推断） */
  readOnly?: boolean;
  /** 权限详情条目（P2 属性“权限”页签使用） */
  aclEntries?: Array<{
    id: string;
    principal: string;
    role: "owner" | "editor" | "viewer" | "custom";
    canRead: boolean;
    canWrite: boolean;
    canDelete: boolean;
  }>;
  /** 预览面板补充的键值信息，按顺序展示 */
  previewDetails?: Array<{ label: string; value: string }>;
}
```

**扩展元数据的读取与写入刷新约定：**

- **统一读取**：业务代码一律通过 `@win-explorer/luban-explorer` 导出的 `getLubanMeta(item)` 读取扩展字段，不在组件里分散写 `item.meta as LubanFileMeta`。
- **统一写入刷新（P2 打标、属性与权限修改）**：调用对应扩展适配器（如 `tags.assign`、`permissions.updateAttributes`）成功后，对受影响的目录调用 core 的 `invalidate` 并触发通用变更信号 `mutationSeq`（让按需监听的标签、磁盘等扩展模块自行重拉数据），不要在组件里另存一份临时覆盖状态。当前阶段不修改 `packages/core`；只有未来确需单条局部更新而不刷新整个目录时，再按 [CORE-UPSTREAM-DIFF.md](CORE-UPSTREAM-DIFF.md) 单独评估。

### 2. 业务能力扩展协议（`LubanExplorerAdapter`）

组件只接收一个 `adapter`，类型为 `LubanFileSystemAdapter = FileSystemAdapter & LubanExplorerAdapter`。基础文件操作由 `FileSystemAdapter` 提供。宿主可以直接实现可选字段，也可以用 `createLubanAdapter(baseAdapter, extensions)` 为现有适配器添加能力。完整签名见 [adapter.ts](../../packages/luban-explorer/src/types/adapter.ts)。

- 侧边栏展开且提供了 `drives.list` 时才读取磁盘容量。文件写入成功后，已挂载的侧边栏会刷新容量。
- `tags.list` 提供标签和计数。提供 `tags.listFilesByTag` 时可跨目录筛选，否则只按当前目录条目的 `meta.tagIds` 筛选。
- `tags.assign(paths, tagIds)` 用完整的标签集合替换这些条目原有的标签，空数组表示清空。请让目录列表、搜索结果和跨目录筛选结果都返回最新的 `meta.tagIds`。例如，同时选中“紧急”和“待处理”两个文件并添加“归档”时，组件会分别提交“紧急、归档”和“待处理、归档”。
- 侧栏根据 `tags.create`、`tags.update`、`tags.remove` 开放新增、编辑和删除。新增和修改要返回保存后的标签，删除标签时适配器需要同步移除文件上的关联。各次调用独立生效，失败后重试会跳过已经成功的操作。宿主可通过 `onError` 的 `info.operation` 区分文件打标失败（`assignTags`）和标签管理失败（`saveTags`）。
- 从 `@win-explorer/ui/luban` 引入 `LubanColorPicker` 和 `LubanColorPickerProps`。用 `label` 标注入口，`value` 指定当前值。浮层顶部提供标题和关闭按钮，中间支持拖动调色盘、色相条和输入 HEX、RGB，底部提供“取消”和“确定”按钮。调整颜色时只更新预览，点击“确定”或在输入区按回车后，`onValueChange` 返回修改后的六位 HEX 色值。点击“取消”、右上角关闭按钮、按 Esc 或点击外部都会放弃本次调色。默认显示圆点，可通过 `children` 改用图标，通过 `align` 指定对齐边缘，通过 `disabled` 禁用入口。标签管理弹窗只更新草稿，点击“保存”才提交。
- `openWith` 提供打开方式。权限编辑留到 P2 第四批。`transfers`、`archive`、`share` 是标有 `@experimental` 的 P3 预览协议，正式实现前签名可能调整。

```ts
export interface LubanDriveInfo {
  id: string;
  label: string;
  /** 点击磁盘卡片后跳转的根路径，例如 "/" 或 "/disk-z" */
  rootPath: string;
  /** 已用字节数 */
  usedBytes: number;
  /** 总容量字节数 */
  totalBytes: number;
  /** 副标题或网络地址展示文本 */
  subtitle?: string;
}

export interface LubanTagItem {
  id: string;
  name: string;
  /** 标签圆点颜色（CSS 色值或引用 --luban-tag-* 变量） */
  color: string;
  count: number;
}

export interface LubanTransferTask {
  id: string;
  kind: "upload" | "download" | "compress" | "extract";
  name: string;
  status: "queued" | "running" | "completed" | "failed" | "paused";
  /** 0 ~ 100 */
  progress: number;
  transferredBytes?: number;
  totalBytes?: number;
  errorMessage?: string;
  createdAt: number;
}

export interface LubanShareInfo {
  url: string;
  expiresAt?: number;
  passwordProtected?: boolean;
}

export interface LubanOpenWithOption {
  id: string;
  label: string;
  icon?: React.ReactNode;
}

/**
 * LUBAN 版专属的可选能力扩展协议。
 * 所有子模块均为可选，宿主按实际后端能力接入；Playground 使用内存 Mock 实现。
 */
export interface LubanExplorerAdapter {
  /** 左侧磁盘空间列表（P1 使用） */
  drives?: {
    list(): Promise<LubanDriveInfo[]>;
  };
  /** 标签读取、按标签筛选与管理（P1 只读展示与筛选，P2 支持增删改与打标） */
  tags?: {
    list(): Promise<LubanTagItem[]>;
    listFilesByTag?(tagId: string, opts?: { signal?: AbortSignal }): Promise<import("@win-explorer/core").FileItem[]>;
    assign?(paths: string[], tagIds: string[]): Promise<void>;
    create?(input: { name: string; color: string }): Promise<LubanTagItem>;
    update?(id: string, patch: { name?: string; color?: string }): Promise<LubanTagItem>;
    remove?(id: string): Promise<void>;
  };
  /** 传输任务列表：上传、下载、压缩的后台记录（P3 使用） */
  transfers?: {
    list(): Promise<LubanTransferTask[]>;
    subscribe?(listener: (tasks: LubanTransferTask[]) => void): () => void;
    cancel?(taskId: string): Promise<void>;
    retry?(taskId: string): Promise<void>;
    remove?(taskId: string): Promise<void>;
    upload?(targetDir: string, files: File[]): Promise<LubanTransferTask[]>;
    download?(paths: string[]): Promise<LubanTransferTask[]>;
  };
  /** 压缩与解压（P3 使用） */
  archive?: {
    compress(paths: string[], options: { name: string; format: "zip" | "7z" | "tar.gz"; targetDir?: string }): Promise<LubanTransferTask>;
    extract(path: string, targetDir: string): Promise<LubanTransferTask>;
  };
  /** 文件共享链接（P3 使用） */
  share?: {
    createLink(path: string): Promise<LubanShareInfo>;
    getLink?(path: string): Promise<LubanShareInfo | null>;
  };
  /** 属性与权限更新（P2 使用） */
  permissions?: {
    updateAttributes(path: string, patch: { readOnly?: boolean; hidden?: boolean }): Promise<void>;
    updateAcl?(path: string, entries: NonNullable<LubanFileMeta["aclEntries"]>): Promise<void>;
  };
  /** “打开方式”菜单选项与执行（P2 使用） */
  openWith?: {
    listOptions(item: import("@win-explorer/core").FileItem): Promise<LubanOpenWithOption[]>;
    open(item: import("@win-explorer/core").FileItem, optionId: string): Promise<void>;
  };
}
```

### 3. 文件管理器与窗口外壳

直接渲染 `<LubanFileExplorer />` 即可嵌入网页。需要独立标题栏时，在外层包裹 `<LubanWindow>`，由它接收 `title`、`onMinimize`、`onMaximize`、`onClose`、`className`、`style` 和 `children`。窗口外壳不改变侧边栏的初始状态。

| 文件管理器属性 | 用法 |
| --- | --- |
| `adapter`、`initialPath` | 必须提供适配器。初始路径默认为 `/`，切换数据源时请更换组件的 `key`。 |
| `defaultSidebarOpen`、`defaultPreviewOpen` | 侧边栏和预览面板默认关闭，按需分别设为 `true`。 |
| `defaultViewMode`、`onViewModeChange` | 默认使用 `large-icons`。组件自行管理视图，宿主可在回调中保存偏好。隐藏文件由界面中的开关控制。 |
| `renderCommandBarActions` | 接收 `{ currentPath, selectedItems }`，返回命令栏中要显示的内容。省略时不占位。 |
| `onOpenFile`、`onSelectionChange`、`onNavigate` | 分别接收打开的文件、选中的条目列表和导航后的路径。选区包含跨目录标签结果中选中的条目。 |
| `onError` | 接收错误和操作信息。返回 `false` 可关闭本次内置错误轻提示。 |
| `className` | 为文件管理器根元素添加类名。 |

完整类型见 [LubanFileExplorerProps](../../packages/luban-explorer/src/types/explorer.ts) 和 [LubanWindowProps](../../packages/luban-explorer/src/LubanWindow.tsx)。接入示例见 [包使用说明](../../packages/luban-explorer/README.md)。

## 四、LUBAN 版里程碑拆分总览

为了保证每一期都能在 Playground 里完整跑通并人工验收，按产品稿 `06 Screens` 的 A～I 分区拆成三个里程碑：

| 里程碑 | 主题 | 覆盖 Figma 分区 | 核心交付 |
| :--- | :--- | :--- | :--- |
| **P1** | 骨架、核心浏览与基础操作 | A 基础、B 布局（不含分栏）、C 新建、D 搜索、I 网页内嵌 | 新包搭建、`--luban-*` 变量与基础控件、双模式布局壳、磁盘与标签侧栏、5 种视图、右侧预览面板、基础增删改与多选框选、Playground 独立页与内嵌页 |
| **P2** | 分栏视图、目录操作与属性权限 | B 分栏视图、E 右键与复制/移动/标签管理、F 文件属性设置 | Miller Columns 多列分栏视图、复制到/移动到目录选择弹窗、右键打标与“所有标签”管理、打开方式子菜单、属性弹窗（常规与权限页签） |
| **P3** | 传输列表、压缩解压与文件共享 | G 传输列表与压缩、H 文件共享 | 上传/下载/压缩后台传输列表（浮层、隐藏与查看全部）、加到压缩文件与解压缩流程、文件共享链接弹窗与 Playground 共享下载演示页 |

### 验收方式说明

LUBAN 版不复用 Win11 主线的 `#/compare` 与 `pnpm visual:audit`，而是维护一套**完全独立、以 Figma 产品稿为唯一参照物**的视觉还原与验证体系：

1. **图标资产隔离**：严禁使用 Win11 `<FileIcon />` 或 `@fluentui/react-icons`；全部文件与界面操作图标从 Figma 产品稿导出为离线 SVG，存放在 `packages/ui/src/icons/luban/`，清单见 [LUBAN-ASSETS-INVENTORY.md](LUBAN-ASSETS-INVENTORY.md)。
2. **基准图与对比页**：1× Figma 基准截图与图层坐标存放在 `docs/measurements/luban-figma/`，在 Playground 的 `#/luban-compare` 中支持左右分栏与叠图对比；规范见 [LUBAN-VISUAL-BASELINE-GUIDE.md](LUBAN-VISUAL-BASELINE-GUIDE.md)。
3. **自动化视觉体检**：通过 `pnpm visual:audit:luban --scope p1` 按标题栏、侧边栏、路径搜索栏、命令栏、内容区、预览面板、状态栏 7 个区域生成差异率报告与三联对比图，并配合 `.agents/skills/luban-visual-alignment-sop/SKILL.md` 迭代修复。
4. **交互与工程校验**：对照 `docs/acceptance/P<n>-<slug>.md` 在 `#/luban-explorer` 与 `#/luban-embed` 完成交互验收，并跑通 `pnpm build`、`pnpm typecheck`、`pnpm test`、`pnpm exec biome check packages apps`。
5. **可访问性忽略注释说明**：`packages/luban-explorer/src/components/` 中的 10 处 `biome-ignore lint/a11y/useKeyWithClickEvents`（列表项点击、空白区点击、地址栏空白点击）是因为键盘交互已由外层容器统一承接；Biome 的该规则为静态 JSX 检查，抽成 Hook 无法消除，因此按设计现状保留带原因说明的注释。
