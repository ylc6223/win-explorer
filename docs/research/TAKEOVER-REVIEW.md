# 项目接管评审与质量整改方案

这份文档记录了 2026-12 接管仓库时的一次全面评审。前半部分讲清现状和问题，后半部分是整改方案和建议的推进顺序。整改正式开工时，按里程碑流程把第六节的批次搬进 `plans/` 和 `acceptance/` 的配对文档，本文之后只作归档，不再勾选进度。

> 评审基于提交 `2030685`。当时 `pnpm build`、`pnpm typecheck`、`pnpm test`（core 174、ui 51、file-explorer 70，共 295 条）和 `pnpm exec biome check packages apps` 全部通过。根目录的 `pnpm check`（`biome check .`）不通过，原因见 [2.6](#26-agents-目录的提交约定)。

---

## 一、技术栈与整体结构

| 方面 | 实际使用 |
| :--- | :--- |
| 仓库与构建 | pnpm 10.26 workspace + Turborepo 2.5。三个库用 tsup 8 输出 ESM，Playground 用 Vite 6 |
| 语言 | TypeScript 5.8，开启 `strict`、`noUncheckedIndexedAccess`、`verbatimModuleSyntax` |
| 界面 | React 19（对外兼容 ≥18），Tailwind v4 加 `we:` 前缀，shadcn/ui v4（底层 `radix-ui`），界面图标用 `@fluentui/react-icons`，表头用 `@tanstack/react-table` v9 |
| 状态 | `zustand/vanilla` 5，不依赖 React |
| 质量工具 | Vitest 3 + jsdom + Testing Library 跑单测，Biome 1.9 做规范检查，Playwright 跑端到端、像素对比和性能脚本 |

数据从下往上流动：

```text
FileSystemAdapter（目前只有 MemoryAdapter）
  → createFinderStore：把 cache、navigation、operations、selection、search、clipboard 等 9 组动作装进一个 store
    → FinderStoreProvider：每个 <FileExplorer /> 实例一个 store，组件用 useSyncExternalStore 按需订阅
      → ExplorerOperationsProvider：删除确认、粘贴冲突、轻提示这些界面流程
        → ExplorerLayout → NavigationBar / CommandBar / SidebarNav / ExplorerContent / StatusBar
```

三个包之间的依赖是单向的（core ← ui ← file-explorer），没有发现越界引用，多实例之间也没有共享全局状态。项目里没有 HTTP 请求层，所有数据读写都通过 Adapter 协议完成。README 里写的“Mock/REST 适配器”实际只有 `MemoryAdapter`。

## 二、问题清单

整体来看，core 引擎质量较高：请求竞态、取消、缓存失效、替换前备份与回滚都处理到了，也有测试覆盖。问题主要在三方面：同一件事在 core 和业务层各做了一遍、错误和文案没有统一出口，以及一些工程约定缺失。

下表的“处理决定”是 2026-12 与项目负责人确认的结果。

### 2.1 shadcn 组件全量集成（刻意保留）

`components/ui/` 下有 56 个 shadcn 组件，Win11 封装层目前用到其中 9 个。全量集成是刻意的选择，作为 UI Kit 的长期储备。

JS 层面确实可以按需引入：tsup 按组件分别打包，再加上 `sideEffects` 声明，`scripts/check-ui-treeshake.mjs` 实测只导入 `FileExplorer` 时不会混入 recharts 等重型依赖。不过还有三件事不会因为按需引入而消失：

1. **样式文件没有按需。** `theme.css` 里的 `@source "../"` 会扫描全部组件，生成的 `styles.css` 是一整个文件。实测全量为 154 KB（gzip 后 22 KB），只扫描用到的 9 个组件时为 56 KB（gzip 后 9 KB）。宿主引入一次样式，就要为 47 个没用的组件付出大约 2.4 倍的 CSS 体积。
2. **依赖仍然会被安装。** 20 个运行时依赖都写在 `dependencies` 里，宿主安装时全部进入 `node_modules` 和锁文件。其中 `zod`、`@hookform/resolvers`、`date-fns` 在源码里一处 import 都没有。
3. **全部组件都成了公共 API。** `index.ts` 用 `export *` 导出全部组件。以后用 shadcn CLI 升级这些组件、改动它们的 Props，对使用方来说就是破坏性变更。

**决定（已确认）**：file-explorer 会作为公共依赖给其他项目使用，未来也会有项目直接引入 ui 里的 shadcn 组件。因此采用“拆分样式 + shadcn 改为子路径导出”的方案，具体做法见第五批。第 2 点（依赖仍会被安装）暂不处理，以后真有需要时再考虑把 shadcn 组件拆成独立的包。

### 2.2 打包里同时有两套图标库（暂时忽略）

shadcn 基础组件自带 `lucide-react`，业务层用 Fluent 图标，只导入 `FileExplorer` 时两套都会打进去。

### 2.3 `packages/ui/assets/icons/daedalos/` 约 4.3 MB 资源（暂不处理）

代码里没有引用这些资源，版权来源也没有说明。

### 2.4 core 写好的功能，界面只用了一半

1. core 里有一张“标准动作表”`finderActions`，每个动作包含两部分：**这个按钮现在能不能点**（`isEnabled`），以及**点了以后做什么**（`run`）。界面层只用了“能不能点”。“点了做什么”在 `ExplorerOperationsContext`、`useExplorerKeyboard` 里各写了一遍，两边行为已经不一致。例如 core 新建文件夹叫 `untitled folder`，界面叫“新建文件夹”。
2. core 的 store 能上传、读写文件，还会把最近一次出错的信息记在 `lastError` 里。界面上没有任何地方用到这些功能，宿主也拿不到。
3. core 的配置 `FinderConfig` 支持“单选还是多选”（`selectionMode`）和“拖入文件后怎么上传”（`onUpload`），但界面层每次都传入写死的默认配置 `DEFAULT_CONFIG`，这两个选项实际上不起作用。

### 2.5 零散残留（暂时不处理）

- `CORE_VERSION = "0.0.1"` 写死在代码里，只在测试里用到。
- `ExplorerContent` 的 `isActive` / `showFocusRing` 两个 Props 从来没有人传入。
- `useIsMobile` 导出了但没有人用。
- 命名和注释里带着里程碑编号，例如 `M3_SHORTCUTS`，以及“M5/M6 再做”这类说明。
- Playground 首页仍挂着“叠图对比（旧版备份）”，`docs/handover/` 下同一份交接文档有两个版本。

### 2.6 `.agents/` 目录的提交约定

**决定：`.agents/` 要纳入版本控制，便于统一管理 Skill。** 现有的几处约定与这个决定冲突，需要一起改正：

- `AGENTS.md` 第五节写着“不要将 `.agents/` 纳入版本控制”，第四节的校验命令注释写着“跳过本地 `.agents/` 目录”。
- `.agents/skills/milestone-sop/SKILL.md` 收尾归档第 3 步要求确认 `.agents/` 没有进入暂存区。
- `biome.json` 没有忽略 `.agents/` 和 `docs/measurements/`，所以根目录的 `pnpm check` 会检查这两个目录并报错（`.agents/skills` 下 11 处，`docs/measurements` 下 9 处）。

### 2.7 同一件事在不同地方各做一遍

1. **一个动作由谁决定，分散在四个地方。** core 的 `finderActions`、`ExplorerOperationsContext`、`useExplorerKeyboard` 各自有一套实现（后两者自己处理 back / forward / up / selectAll），命令栏和右键菜单再分别调用它们。改一个行为要改好几处。
2. **文件名校验有两套。** 界面先用 `validateWindowsName`（中文提示），store 内部再用 `validateName`（英文提示）检查一遍，两套规则也不一样。`commitRename` 先把输入去掉首尾空格，却拿原始输入做校验，用户输入“ a”时会被提示“不能以空格开头”，而 Windows 的做法是直接去掉空格。
3. **出错时的处理方式至少有五种。** store 会写入 `lastError`，但没有人读；store 也会调用 `onError`，但 `FileExplorerProps` 没有把它暴露给宿主；有的操作把错误抛出来，再由界面捕获后弹提示；目录加载失败时在内容区直接显示；搜索失败时由一个 effect 弹提示。core 抛出的英文 `message` 会被原样拼进中文提示，用户会看到中英文混在一起。
4. **重复的小工具函数。**

   | 功能 | 重复情况 |
   | :--- | :--- |
   | 读取目录下的子项名称 | `ExplorerOperationsContext` 的 `getNamesInDir` 与 core `operations.ts` 的 `namesIn` 实现相同 |
   | `useIsomorphicLayoutEffect` | ui 包里有一份但没有导出，file-explorer 里又写了两份 |
   | 判断事件是否来自输入框 | 3 处写法不一致：键盘 Hook 包含 `select`，右键菜单不包含 |
   | 文件大小格式化 | core 的 `formatFileSize`、业务层的 `formatSelectionSize`、Playground 的 `formatBytes` |
   | 粘贴同名检测 | 界面的 `pasteItems` 和 core 的 `planTransfers` 各算一遍 |

5. **为了复用判断伪造状态。** `requestDelete`、`cutItems` 为了套用 `isEnabled`，构造了一个假的 state：`{ ...state, selectedPaths: new Set(targets) }`。

### 2.8 硬编码、类型与隐患

**类型方面基本干净。** 没有 `any`，只有少量 `as unknown as` 和下标访问后的 `as X`。最值得留意的是 `createFinderStore.ts` 里的 `?.adapter as FileSystemAdapter`，它把“可能取不到”的情况掩盖掉了。

**硬编码**

- 中文文案和 `"zh-CN"` 区域设置散落在各个组件里，没有任何多语言机制。
- `measureGridColumns` 的 DOM 查询依赖 `aria-label="文件列表"` 这个中文字符串。
- `CommandBar` 里的按钮宽度（85 / 40 / 48 / 8 px 等）是从 `explorer.css` 手工抄过来的，CSS 一改这里就对不上。

**性能**

- 列表还没有虚拟滚动（已规划在 M6）。
- 每一行有 4 个以上的 store 订阅，其中“是否被剪切”用 `clipboard.paths.includes` 判断，开销是行数乘以剪贴板条目数。
- `ExplorerOperationsContext` 的 value 里包含 `toasts`。每弹出或关闭一条提示，8 个使用这个 Context 的组件都会重新渲染，包括 `DetailsView`、`LargeIconsView` 和 `InlineRenameInput`。

**实际缺陷**

- **复制地址会误报成功。** `copyItemPaths` 在浏览器没有剪贴板 API 时什么都没写，却照样提示“已复制文件地址”。
- **二进制文件写入后会损坏。** `MemoryAdapter.writeFile` 把所有内容都转成文本保存，上传图片之类的二进制文件时内容会坏掉。
- **持久化有三个隐患。** `storagePersist` 每次变更都把整棵文件树序列化后写入 Storage；写满配额时抛出的异常没有处理；默认存储键名 `"react-finder"` 是从上游带过来的。

**安全方面风险很低。** 没有 `innerHTML`、`eval` 这类用法，SVG 以 data URL 内联。

**工程方面**

- Playground 直接 import `docs/measurements` 下的截图，打包产物有 20 MB。
- README 里写着 `/Users/jerry/...` 这样的本机绝对路径。

## 三、最核心的入口文件

| 文件 | 负责什么 |
| :--- | :--- |
| `packages/core/src/core/types.ts` | `FileSystemAdapter` / `FileItem` 协议，所有数据源都按这份约定接入 |
| `packages/core/src/core/store/createFinderStore.ts` | 组装 store：挂载位置、运行时上下文、9 组动作、`start` / `destroy` 生命周期 |
| `packages/core/src/core/store/operations.ts`（配合 `cache.ts`） | 文件写操作的完整流程：批量规划、并发执行、替换前备份与回滚、写入缓存、延迟刷新 |
| `packages/file-explorer/src/index.tsx` + `context/FinderStoreContext.tsx` | 对外的 `<FileExplorer />` Props；为每个实例创建 store，兼容 StrictMode |
| `packages/file-explorer/src/context/ExplorerOperationsContext.tsx` | 业务层的操作中心：新建、重命名、删除确认、粘贴冲突、轻提示 |

## 四、缺失的工程约定

1. **没有 CI。** 仓库里没有 `.github/`，所有校验都靠手动执行。端到端和视觉回归要先手动启动 dev server，也没有提交前的钩子。
2. **没有错误边界。** 某个子组件渲染时抛错，会把宿主页面一起拖垮；宿主也没有 `onError` 回调可以接收错误。
3. **没有许可证和发布约定。** 根目录和各个包都没有 LICENSE。core 改编自 react-finder（Apache-2.0，已有 NOTICE 文件），ui 里还带着 daedalOS 的资源。三个库既没有标记 `private`，也没有 `license` 字段，现在发布有合规风险。版本号全是 0.0.1，没有 changesets 之类的版本管理。
4. **环境与配置约定缺失。** 库本身目前确实不需要环境变量，只有端到端测试用到 `EXPLORER_E2E_URL`。等到接入真实后端的 Adapter 时，鉴权、超时、重试、baseURL 都还没有约定。仓库里也没有 `.nvmrc`，Node 版本只靠 `engines` 字段约束。
5. **测试配置不统一。** 只有 ui 包有 `vitest.config.ts`；file-explorer 靠在每个测试文件顶部写 `// @vitest-environment jsdom` 来切换环境；Playground 用 `--passWithNoTests` 跳过，实际没有测试。项目也没有覆盖率门槛。

## 五、三个“多套实现”问题的设计方案

这三个问题有一个共同的根源：**core 负责判断，业务层负责呈现，但两层之间的边界没有说清楚**，结果业务层把 core 的工作又做了一遍。三个方案都遵循同一条分工：

- **core** 只产出结构化结果：能不能做、做了什么、出了什么错（错误码），不产出任何给用户看的文字。
- **业务层** 只负责呈现：确认弹窗、冲突弹窗、提示，以及把错误码翻译成用户能看懂的文案。

### 5.1 动作：一张命令表，三个入口共用

**目标**：命令栏、右键菜单、快捷键都只说“我要执行 `delete`，对象是这些文件”，不再各自实现逻辑。

1. **core 的 `ActionContext` 增加显式目标 `targets?: readonly string[]`。** `actionTargets` 优先使用它，然后才看右键目标和当前选区。这样 `requestDelete`、`cutItems` 不用再伪造 state。
2. **core 的 `finderActions` 继续作为唯一的“能不能做”判断。** `newFile`、`newFolder` 的默认名称改为由调用方传入（或通过 store 选项配置），core 里不再写死 `untitled folder`。
3. **业务层把 `ExplorerOperationsContext` 改成一张命令表**，类型大致是 `Record<ExplorerCommandName, { isEnabled, run }>`：
   - 大多数命令直接复用 `finderActions` 的 `isEnabled` 和 `run`；
   - 需要界面参与的命令（删除要先确认、粘贴要先处理同名、新建后要进入改名、复制地址）只改写 `run`，内部仍调用 core 的 store 方法；
   - 对外提供 `useExplorerCommand(name, ctx)`，返回 `{ enabled, run }`。
4. **三个入口只做映射**：`useExplorerKeyboard` 只负责“按键 → 命令名”（方向键导航除外），命令栏和右键菜单只负责“按钮 → 命令名”。
5. **`FinderConfig` 从 Props 传入**（`selectionMode` 等），不再到处使用写死的 `DEFAULT_CONFIG`。

这张命令表也是 M5“右键菜单和命令栏可以增加、隐藏、替换项目”的基础：业务方定制菜单时，只需要往表里加命令或替换某个命令的 `run`。

### 5.2 文件名校验：一套规则，返回错误码

**目标**：界面实时提示和 store 最终校验用的是同一套规则，提示文案只在一个地方维护。

1. **core 只保留一个校验函数**：`validateName(name, { rules: "windows" | "posix" })`，返回错误码或 `null`，不返回文字。错误码为 `"empty" | "reserved" | "invalid_char" | "edge_whitespace" | "trailing_dot"`。
2. **store 增加 `nameRules` 选项**（`FileExplorer` 默认传 `"windows"`），`rename`、`createFile`、`createDirectory` 用同一套规则校验。校验失败时抛出 `FinderError("invalid_name")`，把具体错误码放在错误对象里。
3. **同名检测也放到 core。** 新增一个读取同级名称的 selector，界面实时检测时调用它；`rename` 在调用 Adapter 前也检查一遍，抛出 `exists`。Adapter 本身仍按协议在目标已存在时抛出 `exists`，作为最后一道保护。
4. **首尾空格的约定**：按 Windows 的做法，先去掉首尾空格再校验，`edge_whitespace` 只在 `posix` 规则下生效。
5. **业务层只负责翻译**：用错误码到中文文案的映射表（见 5.3）显示提示，删除组件里手写的提示文字。

### 5.3 错误处理：core 只出错误码，界面一个出口

**目标**：每个错误只走一条路径，宿主可以接管，用户看到的永远是完整的中文提示。

1. **core 补全错误码，并附带上下文。** `FinderErrorCode` 增加 `invalid_name`、`cross_location`（跨盘粘贴）、`conflict`（批量同名冲突）等。`onError` 的参数改为 `(error, { operation, locationId, paths })`，让接收方知道是哪个操作出的错。`message` 只用于调试，不直接展示给用户。
2. **保留 `lastError`，但 FileExplorer 界面不使用它（已确认）。** `lastError` / `clearError` 是从上游 react-finder 沿用下来的公开接口，服务的是直接使用 `@win-explorer/core` 自己写界面的项目，方便它们随时查询“最近一次错误”。FileExplorer 的界面和它的使用方统一走 `onError`：按 API 草案，store 不对外暴露，使用方本来就读不到 `lastError`。删除它没有可见的收益，反而会改动 core、测试和两份文档，还会让本地代码和上游差得更远。也不用它作为界面的错误来源，因为它只记最近一次，同一个错误连续出现两次时订阅方收不到通知，并发操作失败时也会互相覆盖。
3. **业务层只有一个出口 `reportError(error, context)`**：
   - 通过“错误码 + 操作 → 文案”的映射表生成中文提示（例如 `delete + permission` →“你没有删除该项目的权限”），这张表也是 M5 多语言语言包的第一部分；
   - 先调用宿主传入的 `onError`，宿主返回 `false`（或调用 `preventDefault`）时不显示内置提示，否则弹出提示；
   - store 的 `onError`、命令执行失败、搜索失败都汇总到这里。
4. **展示位置按场景区分，但都走同一个出口。** 目录加载失败仍在内容区显示“重试”，因为这是页面状态而不是一次性提示；文案同样来自映射表。
5. **在 `<FileExplorer />` 根部加错误边界。** 渲染出错时只在组件区域显示“出现问题，重新加载”，同时通过 `onError` 通知宿主，不再把宿主页面拖垮。

## 六、整改方案与推进顺序

建议把整改作为一个独立里程碑（暂定 **M4.2 质量整改**），放在 M4.1 收尾之后、M5 开工之前。原因是第二到第四批正好是 M5 的前置条件：M5 要做的 `onError` 回调、多语言、自定义菜单项，分别依赖统一的错误出口、文案映射表和命令表。先整改再做 M5，可以避免在旧结构上叠加新功能。

每批都要跑通 `pnpm build`、`pnpm typecheck`、`pnpm test`、`pnpm exec biome check packages apps`，并补充对应的测试。

### 第一批　改正约定与修复实际缺陷（风险低，可以随时做）

| 编号 | 内容 | 涉及位置 |
| :--- | :--- | :--- |
| 1.1 | 改正 `.agents/` 的提交约定（见 2.6），`biome.json` 忽略 `.agents/` 和 `docs/measurements/`，让根目录 `pnpm check` 通过 | `AGENTS.md`、`milestone-sop`、`biome.json` |
| 1.2 | 更新 README：去掉“Mock/REST 适配器”的不实描述和本机绝对路径 | `README.md` |
| 1.3 | 复制地址：没有剪贴板 API 时提示失败，不再误报成功 | `ExplorerOperationsContext.tsx` |
| 1.4 | 二进制写入：`VirtualFS` 按 `Uint8Array` 或 Blob 保存内容，读取时保留原始字节和 MIME 类型；快照序列化时用 base64 | `memoryAdapter.ts`、`virtualFs.ts` |
| 1.5 | 持久化：写满配额时捕获异常并通过 `onError` 报告，连续变更合并后再写入；默认键名改为 `win-explorer` | `persist.ts` |
| 1.6 | 把 `toasts` 从操作 Context 中拆出来，单独提供给 `WinToastViewport`，弹出提示时列表不再重新渲染 | `ExplorerOperationsContext.tsx`、`ExplorerLayout.tsx` |

### 第二批　统一错误处理（方案 5.3）

| 编号 | 内容 |
| :--- | :--- |
| 2.1 | core 补全错误码，`onError` 附带操作上下文。保留 `lastError` / `clearError`，在 `packages/core/API.md` 中写明 FileExplorer 界面统一走 `onError`（同步更新 `CORE-UPSTREAM-DIFF.md`） |
| 2.2 | 业务层新增“错误码 + 操作 → 文案”映射表和唯一出口 `reportError`，现有五种处理方式全部改为调用它 |
| 2.3 | `FileExplorerProps` 增加 `onError`，支持宿主接管内置提示（同步更新 `API-DRAFT.md`） |
| 2.4 | `<FileExplorer />` 根部增加错误边界 |

### 第三批　统一文件名校验（方案 5.2）

| 编号 | 内容 |
| :--- | :--- |
| 3.1 | core 合并为一个 `validateName(name, { rules })`，返回错误码；store 增加 `nameRules` 选项 |
| 3.2 | 同名检测移入 core，界面实时校验和 store 提交共用同一套规则 |
| 3.3 | 改名时先去掉首尾空格再校验，提示文案改为来自映射表 |

### 第四批　统一动作与命令表（方案 5.1）

| 编号 | 内容 |
| :--- | :--- |
| 4.1 | `ActionContext` 增加 `targets`，去掉伪造 state 的写法；新建的默认名称改为由调用方传入 |
| 4.2 | `ExplorerOperationsContext` 改为命令表，提供 `useExplorerCommand` |
| 4.3 | 命令栏、右键菜单、快捷键都改为只调用命令名；`FinderConfig` 从 Props 传入 |
| 4.4 | 合并 2.7 中的重复工具函数：同级名称读取用 core 的 selector，`useIsomorphicLayoutEffect` 从 ui 包导出，判断输入框的函数合并为一个，文件大小格式化统一用 core 的函数加参数 |
| 4.5 | 粘贴同名检测改为调用 core 的规划函数（把 `planTransfers` 的冲突检测部分导出为只读的 `previewTransferConflicts`），不再在界面重算 |

### 第五批　UI Kit 收尾（方案已确认）

这一批会改动 `@win-explorer/ui` 的公共接口，属于破坏性变更。要在出现外部使用方之前完成，否则就要发版本并写迁移说明。

| 编号 | 内容 |
| :--- | :--- |
| 5.1 | **主入口只保留 Win11 组件。** `@win-explorer/ui` 主入口只导出 Win11 封装组件、图标、Hooks 和 `cn`；56 个 shadcn 组件改为从子路径 `@win-explorer/ui/shadcn` 导出（`package.json` 的 `exports` 和 tsup 入口同步调整） |
| 5.2 | **样式拆成两份。** `styles.css` 只包含 Win11 封装层及其用到的基础组件，file-explorer 的样式继续自动引用它；新增 `shadcn.css`，包含全部 shadcn 组件的样式，供直接使用子路径的项目引入。两份共用 `tokens-theme.css` 中的主题变量 |
| 5.3 | **Playground 迁移。** `ComparePage.tsx`、`MeasurePage.tsx`、`measure/FixtureContent.tsx` 的 shadcn 组件 import 改为 `@win-explorer/ui/shadcn`；`main.tsx` 增加引入 `shadcn.css`，并改正第 4 行关于样式覆盖范围的注释 |
| 5.4 | **防止“忘了引入样式”。** shadcn 组件在缺少 `shadcn.css` 时不会报错，只会没有样式。在 ui 的 README 写明引入方式，并在 `scripts/check-ui-treeshake.mjs` 中增加检查：只导入 `FileExplorer` 时，产物里不应出现子路径的代码 |
| 5.5 | **同步文档。** 更新 `docs/specs/API-DRAFT.md` 和 `docs/FILE-EXPLORER-ARCHITECTURE.md` 中关于 ui 导出范围的说明 |
| 5.6 | **保留全部 shadcn 依赖。** `zod`、`@hookform/resolvers`、`date-fns` 目前在源码里没有被引用，但它们属于 shadcn 全量集成的一部分（表单校验、日期组件会用到），按约定保留，不删除 |

改动前后对比：

| 使用方 | 改动前 | 改动后 |
| :--- | :--- | :--- |
| 只用 FileExplorer | 引入一行样式，共 154 KB（gzip 22 KB） | 写法不变，56 KB（gzip 9 KB） |
| 直接用 Win11 组件 | `import { WinButton } from "@win-explorer/ui"` | 不变 |
| 直接用 shadcn 组件 | 从主入口 import，样式已经包含在内 | 从 `@win-explorer/ui/shadcn` import，并额外引入 `@win-explorer/ui/shadcn.css` |
| 升级 shadcn 组件时 | 主入口跟着变，所有使用方都可能受影响 | 只影响子路径的使用方 |

### 第六批　工程化补齐

| 编号 | 内容 |
| :--- | :--- |
| 6.1 | 新增 GitHub Actions：每次 PR 运行 build、typecheck、test、biome；端到端测试单独一个任务，自动启动 Playground |
| 6.2 | 统一测试配置：file-explorer 增加 `vitest.config.ts`，jsdom 环境在配置里声明，不再靠文件头注释 |
| 6.3 | 补充 LICENSE 和各包 `license` 字段；正式发布前三个库先标记 `private: true`；增加 `.nvmrc` |
| 6.4 | 性能小项：“是否被剪切”改为用 Set 判断；`CommandBar` 的按钮宽度改为从 CSS 变量读取 |

### 暂不处理（已确认）

- 2.2 两套图标库并存。
- 2.3 未引用的 daedalOS 图标资源。
- 2.5 零散残留。
- 2.4 第 2 点的上传、读文件入口：属于 M6“从系统拖入文件上传”的范围，到时一并接入。
- 多语言的完整语言包：归 M5。第二批的文案映射表先只覆盖错误提示。
- 大目录虚拟滚动：归 M6。

## 七、决策记录

| 事项 | 结论 | 依据 |
| :--- | :--- | :--- |
| shadcn 组件全量集成 | 保留全部组件和依赖，不以“未使用”为由删减（已写入 `AGENTS.md`） | ui 是公共包，供其他项目直接使用，当前用不到不代表以后用不到 |
| 样式按需与导出范围 | 拆分样式，shadcn 改为从 `@win-explorer/ui/shadcn` 子路径导出（第五批） | file-explorer 会作为公共依赖，未来也会有项目直接引入 shadcn 组件，要趁现在还没有外部使用方时改好导出路径 |
| `lastError` / `clearError` | 保留，FileExplorer 界面统一走 `onError`（第二批 2.1） | 沿用上游接口，服务直接使用 core 的项目；删除没有收益 |
| `.agents/` | 纳入版本控制，改正相关约定（第一批 1.1） | 便于统一管理 Skill |
| M4.2 开工时间 | **暂不开工**，等负责人明确通知 | — |
