# Windows 11 风格 Web 文件管理器：方案评审与架构规划

> [!NOTE]
> 本文只做规划，不涉及编码。基于对 daedalOS、vite-file-explorer 源码的实际阅读，以及你提出的“daedalOS 交互 + Win11React 视觉”思路。

## 一、对你方案的总体评价

方向是对的，而且抓住了最关键的一点：**真正难的是交互，不是长相**。视觉层、交互层、数据层分开，这是整个项目能长期维护的前提。

但有 4 处需要修正或补充，否则会在中后期踩坑：

| # | 你的方案 | 风险 | 建议修正 |
|---|---|---|---|
| 1 | “以 daedalOS 作为功能底座，保留其文件管理交互” | daedalOS 的交互代码默认文件系统是**本地、同步、零延迟、能一次列完整目录**的 BrowserFS。接 REST/S3 后，这些前提全部不成立 | 保留的是**交互行为规范**，不是代码本身。把 daedalOS 当成“交互说明书 + 对照基准”，代码按新的数据模型重新组织 |
| 2 | 数据层 = “把文件系统封装成可替换接口” | 只封装 `readdir/rename` 这类 POSIX 风格接口不够。远端存储有分页、权限、冲突、异步任务、预签名 URL、没有真实目录（S3）等问题 | 数据层要分成**存储适配器 + 任务队列 + 缓存**三部分，并且每个适配器要声明自己支持哪些能力（capabilities） |
| 3 | Window Manager 作为核心交互模块之一 | 嵌入到其他 Web 应用时，大部分场景不需要可拖动窗口；放进核心反而增加耦合 | 窗口管理器做成**可选包**，文件管理器默认是普通的块级组件 |
| 4 | “核查图标及第三方素材授权”放在最后 | Win11React 代码是 CC0，但里面的 Windows 图标、壁纸、Segoe 字体版权归微软，CC0 授不了这些权利。daedalOS 的 `/System/Icons` 情况也一样 | 授权问题要**在第一阶段处理**，这会直接决定图标体系和字体方案 |

---

## 二、建议的分层架构

在你的“三层”基础上再细一点，分成 5 个包（monorepo）：

```mermaid
flowchart TD
  subgraph App["应用层：可直接使用的组件"]
    FE["FileExplorer 文件管理器"]
    FP["FilePicker 文件选择对话框"]
    PP["PropertiesPanel 属性面板"]
  end
  subgraph UI["视觉层：Win11 UI Kit（可换主题）"]
    CM["ContextMenu"]
    CB["CommandBar"]
    TV["TreeView 导航栏"]
    LV["ListView / GridView"]
    DLG["Dialog / Flyout / Toast"]
    TK["Design Tokens：颜色 / 圆角 / 阴影 / 动效"]
  end
  subgraph Interact["交互层：Headless，不含样式"]
    SEL["Selection 选择"]
    DND["Drag and Drop"]
    CLIP["Clipboard"]
    HIS["History 导航历史"]
    KBD["Keyboard / Focus"]
    REN["Rename"]
  end
  subgraph Data["数据层"]
    ADP["StorageAdapter 接口"]
    TASK["TaskQueue 任务队列"]
    CACHE["目录 / 元数据 / 缩略图缓存"]
  end
  subgraph Adapters["适配器实现"]
    REST["REST API"]
    S3["S3 / 对象存储"]
    MEM["内存 / Mock（开发测试用）"]
  end
  WM["可选：WindowManager"]

  App --> UI
  App --> Interact
  Interact --> Data
  Data --> Adapters
  App -.可选.-> WM
```

**各层职责与边界：**

| 层 | 包名示例 | 依赖 | 原则 |
|---|---|---|---|
| 数据层 | `@xxx/fs-core` | 无 UI 依赖，纯 TS | 可以单独在 Node 环境跑单元测试 |
| 交互层 | `@xxx/interactions` | 只依赖 React（hooks） | Headless：只输出状态和事件处理器，不输出 DOM 样式 |
| 视觉层 | `@xxx/win11-ui` | React + tokens | 不知道“文件”是什么，只是通用组件，这就是你说的 UI Kit |
| 应用层 | `@xxx/file-explorer` | 上面三层 | 把三层拼起来，对外暴露简单的 props |
| 窗口层 | `@xxx/window-manager` | 视觉层 | 可选 |

> [!TIP]
> 判断分层是否成功的标准：**换一套 macOS 风格的视觉层，文件管理逻辑一行都不用改；把 S3 换成自建 REST 后端，UI 一行都不用改。**

---

## 三、数据层：接 REST / S3 时最容易低估的部分

这部分是 daedalOS **完全没有参考价值**的地方，需要单独设计。

### 3.1 远端存储与 daedalOS 本地文件系统的差异

| 问题 | daedalOS（BrowserFS） | REST / S3 现实情况 | 对设计的影响 |
|---|---|---|---|
| 延迟 | 接近 0 | 50ms ~ 数秒 | 需要加载态、骨架屏、乐观更新与失败回滚 |
| 目录列表 | 一次全部返回 | 分页 / 游标（S3 每页最多 1000 条） | 列表组件要支持增量加载 + 虚拟滚动；排序和搜索可能要交给服务端 |
| 目录 | 真实存在 | S3 只有前缀，没有真正的目录 | 空文件夹需要用占位对象表示；“重命名文件夹”实际是批量复制 + 删除 |
| 重命名 / 移动 | 原子操作 | S3 没有 rename，只能复制再删除 | 大目录的移动必须走后台任务，要有进度、取消和部分失败处理 |
| 上传下载 | 内存读写 | 分片上传、断点续传、预签名 URL | 任务队列是一等公民 |
| 并发冲突 | 单用户 | 多人同时操作同一目录 | 需要 ETag / 版本号、冲突对话框（替换 / 跳过 / 保留两者） |
| 权限 | 无 | 只读目录、禁止删除等 | 菜单项和工具栏按钮要根据权限动态禁用 |
| 变更通知 | fs watcher | 轮询 / WebSocket / 无 | 缓存要支持失效和手动刷新（F5） |
| 缩略图 | 浏览器端用 wasm 解码 | 应该由服务端生成 | 缩略图从“本地生成”变成“按 URL 拉取 + 缓存” |

### 3.2 适配器接口的设计原则（只列原则，不写代码）

1. **能力声明**：每个适配器声明支持的能力，例如 `rename`、`move`、`copy`、`serverSideCopy`、`multipartUpload`、`thumbnails`、`search`、`trash`、`versioning`、`watch`。UI 根据能力决定菜单项是否显示，不要写死。
2. **统一的数据模型**：定义 `FileEntry`（id、path、name、kind、size、mtime、mime、etag、权限、缩略图 URL、扩展字段），所有适配器都转换成它。**用 id 而不是 path 作为主键**，因为有些后端（如网盘类）路径不是唯一标识。
3. **列表分页**：`list` 统一用游标分页，返回 `{ entries, nextCursor }`。
4. **长操作走任务**：复制、移动、删除、上传、下载统一返回任务对象，由 TaskQueue 负责进度、并发控制、取消、重试和冲突处理。对应 Windows 的“正在复制”对话框。
5. **错误统一分类**：未找到、无权限、冲突、配额不足、网络错误、已取消，UI 根据类别显示不同提示。
6. **取消支持**：所有异步方法接受 `AbortSignal`。

### 3.3 缓存层

- 目录列表缓存（按路径 + 排序参数），切换回来时先显示缓存再后台刷新。
- 乐观更新：新建文件夹、重命名先改本地缓存，失败再回滚。
- 可以直接借用 TanStack Query 的思路，或者干脆在应用层使用它，不必自己写。

---

## 四、交互层：daedalOS 里哪些可以搬，哪些要重写

daedalOS 的 `components/system/Files` 大约有 **7100 行**代码，几个核心文件都很大：`FileEntry/functions.ts` 949 行、`useFolder.ts` 817 行、`useFileContextMenu.ts` 669 行、`FileEntry/index.tsx` 662 行、`useFolderContextMenu.ts` 546 行、`useFileKeyboardShortcuts.ts` 440 行。

| 交互模块 | daedalOS 参考价值 | 迁移方式 | 说明 |
|---|---|---|---|
| Selection 框选、Ctrl/Shift 多选 | 高 | 抽算法，改造为 headless hook | `Selection/functions.ts`、`useSelection.ts` 比较独立，相交判定逻辑可以直接参考 |
| Keyboard / Focus | 高 | 参考行为，重写实现 | `useFocusableEntries`、`useFileKeyboardShortcuts` 的快捷键表是很好的规范清单，但实现里混着桌面和开始菜单的分支 |
| Rename 原地编辑 | 高 | 基本可搬 | 选中时不选扩展名这种细节很值钱 |
| Drag & Drop | 中 | 重写 | 行为可参考，但目标要从本地 fs 改为任务队列；虚拟滚动下拖拽要重新处理 |
| Clipboard（剪切半透明） | 中 | 重写 | daedalOS 的剪贴板是进程内状态，你可能需要跨标签页（BroadcastChannel） |
| Navigation History | 中 | 重写 | 逻辑简单，自己写更干净 |
| 右键菜单内容 | 低 | 只参考菜单项清单 | 代码与 BrowserFS、压缩包、快捷方式深度耦合 |
| Thumbnail | 低 | 不搬 | 改为服务端生成 |
| File Operations | 低 | 不搬 | 改为 TaskQueue |
| Window Manager | 中 | 作为可选包参考 | `react-rnd` 方案可参考 |

> [!IMPORTANT]
> 建议的做法：**先把 daedalOS 里的交互行为整理成一份“交互规范清单”**（每个快捷键、每种鼠标组合、每个边界情况），再按清单实现，并用 Playwright 写成 E2E 测试。这样代码重写了，交互保真度也不会丢。vite-file-explorer 可以作为对照组，同一个操作两边各跑一遍对比。

**交互层还需要补的、daedalOS 没做好的部分：**

- 虚拟滚动（上万文件的目录）
- 无障碍：ARIA `grid` / `treegrid` / `tree` 角色、屏幕阅读器播报选中数量
- 触屏：长按呼出菜单、触摸框选
- 国际化（日期、文件大小格式、中文排序规则），从头把所有文案抽成资源

---

## 五、视觉层：Win11 UI Kit 的参考来源

除了 Win11React 和真实系统截图，还有两个**官方且授权清楚**的参考来源，优先级应该更高：

| 来源 | 用途 | 授权 |
|---|---|---|
| **Fluent 2 设计规范**（fluent2.microsoft.design） | 颜色、圆角、阴影、间距、动效曲线的官方数值 | 设计规范公开 |
| **Fluent UI React v9**（`@fluentui/react-components`） | 现成的 design tokens，可直接复用或参考 | MIT |
| **Fluent UI System Icons** | 图标 | MIT，可商用 |
| **WinUI 3 Gallery** 应用 | 真实控件的交互和尺寸参考（菜单、命令栏、树） | 仅供参考 |
| Win11React | 整体 Web 还原效果参考 | 代码 CC0；**内含的微软素材不在 CC0 范围内** |
| 真实 Windows 11 截图 | 最终视觉对照 | 仅供参考 |

**你列的四个视觉模块，建议的 tokens 先行顺序：**

1. **基础 tokens**：颜色（浅色 / 深色 / 高对比度）、圆角（控件 4px、浮层 8px）、阴影层级、字体栈、间距、动效时长和曲线、Mica / Acrylic 材质。
2. **ContextMenu**：顶部快捷操作图标栏（剪切 / 复制 / 重命名 / 共享 / 删除）、分组分割线、二级菜单、“显示更多选项”。
3. **CommandBar**：新建下拉、图标按钮、分割线、排序 / 查看下拉、溢出菜单（窗口变窄时收进 `...`）。
4. **TreeView 导航栏**：缩进层级、展开箭头动画、悬浮和选中样式（左侧选中指示条）、懒加载子节点。
5. 再往后是 ListView 细节视图、面包屑地址栏、搜索框、Dialog、Toast、Tooltip。

> [!NOTE]
> Mica 材质依赖桌面壁纸取色，Web 上无法真实实现，只能模拟（`backdrop-filter` + 噪点 + 色调叠加），而且嵌入到别人的页面时背景不可控。建议 Mica 作为可关闭的增强效果，默认用纯色。

**样式技术选型需要你决定**：daedalOS 用 styled-components（运行时 CSS-in-JS）。如果要做通用 UI Kit，建议改为 **CSS 变量 + 零运行时方案**（如 vanilla-extract、CSS Modules 或 Tailwind），原因是：主题切换只需改变量、SSR 友好、包体积小、宿主项目不必引入 styled-components。

---

## 六、授权与合规（建议第一阶段就确定）

> [!WARNING]
> 这一项会决定图标、字体和产品命名，越晚处理返工越大。

| 素材 | 风险 | 建议 |
|---|---|---|
| Windows 文件夹 / 此电脑 / 文件类型图标（daedalOS `/System/Icons`、Win11React 中都有） | 微软版权素材，CC0 / MIT 无法覆盖 | 换成 Fluent UI System Icons（MIT），或自绘 / 委托设计相近风格的图标 |
| Segoe UI Variable / Segoe Fluent Icons 字体 | 不允许随 Web 应用分发 | 字体栈写 `"Segoe UI Variable", "Segoe UI", system-ui, ...`，Windows 用户自动用上系统字体，其他系统降级；不打包字体文件 |
| 壁纸 | 微软版权 | 不使用 |
| 产品命名 | “Windows” 是注册商标 | 避免叫“Windows 11 Web UI Kit”，可以用“Fluent 风格 / Win11 风格”这类描述性措辞 |
| daedalOS 代码 | MIT | 保留版权声明即可 |
| Win11React 代码 | CC0 | 无硬性要求，作者希望注明出处 |

---

## 七、分阶段路线图

```mermaid
flowchart LR
  P0["阶段0 规划与规范"] --> P1["阶段1 数据层 + Mock"]
  P1 --> P2["阶段2 交互层"]
  P0 --> P3["阶段3 UI Kit 基础组件"]
  P2 --> P4["阶段4 FileExplorer MVP"]
  P3 --> P4
  P4 --> P5["阶段5 接入真实后端"]
  P5 --> P6["阶段6 FilePicker 等扩展组件"]
```

| 阶段 | 产出 | 完成标准 |
|---|---|---|
| 0 规划 | 交互规范清单、视觉 tokens 表、适配器接口文档、授权方案、技术选型 | 文档评审通过 |
| 1 数据层 | `StorageAdapter` 接口、Mock 适配器（可模拟延迟、分页、报错、权限）、TaskQueue | 纯 TS 单元测试覆盖 |
| 2 交互层 | 选择、键盘焦点、重命名、剪贴板、历史、拖拽的 headless hooks | 对照交互清单的 E2E 测试通过 |
| 3 UI Kit | tokens、Button、ContextMenu、CommandBar、TreeView、ListView、Dialog | Storybook 可浏览，浅色 / 深色都可用 |
| 4 MVP | 可嵌入的 `<FileExplorer adapter={...} />` | 用 Mock 适配器完成浏览、选择、新建、重命名、删除、复制粘贴 |
| 5 真实后端 | REST 适配器、S3 适配器（预签名 URL + 分片上传） | 接入你的第一个业务系统 |
| 6 扩展 | FilePicker、属性面板、上传管理器、可选窗口管理器 | 按需 |

> [!TIP]
> 阶段 1 和阶段 3 可以并行。**Mock 适配器一定要能模拟慢网络和各种错误**，否则 UI 会在真实后端上暴露大量没处理的状态。

---

## 八、需要你决定的事项

1. **框架范围**：只支持 React，还是交互核心要做成框架无关（便于以后支持 Vue）？框架无关成本大约多 30%~50%。
2. **样式方案**：继续用 styled-components，还是换成 CSS 变量 + 零运行时方案？
3. **是否直接基于 Fluent UI React v9 搭建**：用它的 tokens 和无障碍能力，在上面定制外观以贴近 Win11 Shell；还是完全自研组件？前者省很多时间，但外观定制会受限。
4. **后端协议由谁主导**：你是否能控制 REST 后端的接口设计？如果能，可以按前端适配器的需求反向定义接口（比如服务端复制、服务端缩略图、批量操作），会简单很多。
5. **S3 的接入方式**：浏览器直连 S3（预签名 URL）还是全部经过你的后端代理？这影响上传性能和权限模型。
6. **是否需要多人协作 / 实时刷新**：决定是否需要 WebSocket 变更通知和冲突处理。
7. **开源还是内部使用**：决定授权与命名的严格程度。
8. **vite-file-explorer 的定位**：建议只作为“交互对照组”保留，不在其上继续开发。
