# Win Explorer 开发与协作规范（AGENTS.md）

本文件为本仓库的持久化工程与架构指南。所有参与本仓库开发的 AI Agent 与协作者在设计、编码、重构与评审时均须严格遵循以下规范。

---

## 一、项目概览与仓库结构

高保真 **Windows 11 风格（23H2/24H2）Web 文件管理器组件库** 与 **通用桌面级 UI Kit**（React 18/19 + TypeScript Monorepo）。

```text
win-explorer/
├── packages/
│   ├── core/            # @win-explorer/core：纯 TS + Zustand 文件管理引擎（零 UI/React 依赖）
│   ├── ui/              # @win-explorer/ui：Win11 UI Kit + Tailwind v4 隔离样式 + 本地矢量图标
│   └── file-explorer/   # @win-explorer/file-explorer：组合 core 与 ui 的 <FileExplorer /> 组件
├── apps/
│   └── playground/      # Vite 演示与验收环境（支持局域网访问与 Hash 路由导航）
├── docs/
│   ├── ROADMAP.md             # 全局路线图与里程碑总表（仅在开启/完成里程碑时更新）
│   ├── plans/                 # 里程碑实施计划（M<n>-<slug>.md，日常开发唯一进度勾选处）
│   ├── acceptance/            # 里程碑验收清单（与 plans/ 同名配对，仅在验收确认时勾选）
│   ├── specs/                 # 长期契约与规范（ADAPTER-SPEC / API-DRAFT / ASSETS-INVENTORY）
│   ├── research/              # 前期一次性调研与评审归档（ARCHITECTURE-REVIEW / REFERENCE-ANALYSIS）
│   └── measurements/          # Windows 11 实测基准截图、控件树与像素测量数据
└── reference/           # 只读参考仓库（win11React、daedalOS、react-finder、data-table 等），严禁修改任何文件
```

---

## 二、核心架构与三层组件铁律

### 1. 包依赖边界（单向依赖，严禁越界）
- `packages/core`：纯 TypeScript + `zustand/vanilla`，严禁引入 React 或任何 DOM/UI 依赖；必须可在纯 Node 环境通过 Vitest 跑通。
- `packages/ui`：通用桌面级 UI Kit，**不知道“文件管理器业务”是什么**；对外通过根容器 `.we-root`、`data-theme`、`data-material` 实现主题与宿主隔离。
- `packages/file-explorer`：业务应用层，组合 `core` 与 `ui`；多实例必须通过 `FinderProvider` 按实例隔离 `createFinderStore`，严禁使用全局单例状态。

### 2. 三层 UI 组件分层（强制执行）
1. **第 1 层：shadcn/ui v4 基础组件层（`packages/ui/src/components/ui/`）—— 绝对只读，严禁直接修改**
   - 这一层只负责基础结构、Radix ARIA 无障碍与焦点管理，保持与官方 CLI 同步，避免升级冲突。
   - **全量集成是刻意设计**：`@win-explorer/ui` 是给其他项目使用的公共包，必须保留 shadcn/ui 全部组件及其依赖，即使当前只用到其中一部分。不得以“未使用”为由删除组件或其依赖；按需加载通过导出路径与样式拆分解决（见 [接管评审第五批](docs/research/TAKEOVER-REVIEW.md#第五批ui-kit-收尾方案已确认)）。
   - **shadcn 组件一律从子路径 `@win-explorer/ui/shadcn` 引入**，样式对应 `@win-explorer/ui/shadcn.css`；主入口 `@win-explorer/ui` 只导出 Win11 封装组件、图标、Hooks 和 `cn`。
2. **第 2 层：UI Kit 封装层（`packages/ui/src/components/win11/` 与 `packages/ui/src/components/luban/`）—— 组合基础组件，整理高频控件**
   - 所有 Win11 视觉封装（如 `WinButton`、`WinInput`、`WinDivider`，以及后续按需新增的 `WinDropdownMenu`、`WinContextMenu`、`WinDialog` 等）必须通过**引入并组合 `components/ui/` 基础组件**实现，统一从 `@win-explorer/ui` 主入口导出。封装组件新组合一个基础组件时，同步在 `packages/ui/src/styles/win11/theme.css` 的 `@source` 列表和 `scripts/check-ui-treeshake.mjs` 的 `WIN11_BASE_COMPONENTS` 中登记。
   - 对称地，`packages/ui/src/components/luban/` 与 `components/win11/` 并列，通过 `@win-explorer/ui/luban` 独立导出。LUBAN 封装组件新组合一个基础组件时，同步在 `packages/ui/src/styles/luban/theme.css` 的 `@source` 列表和 `scripts/check-ui-treeshake.mjs` 的 LUBAN 白名单中登记（见下述 R9）。
   - 按实际业务需要渐进封装，不提前堆砌未使用的空壳组件。
3. **第 3 层：FileExplorer 业务应用层（`packages/file-explorer/src/components/`）—— 按功能目录拆分，只消费封装层**
   - 按区域组织目录：`navigation/`、`command-bar/`、`sidebar/`、`content/`、`status-bar/`（单文件保持职责单一，避免过大的单文件组件）。
   - 优先消费 `@win-explorer/ui` 的 `win11/` 组件，严禁在业务层裸写重复的原生 `<button>` / `<input>` 和长串重复样式；业务层不得引入 `@win-explorer/ui/shadcn`，缺少的控件先在封装层补一个 `WinXxx`。

### 3. 只读参考目录约束（`reference/`）
- `reference/` 下的所有参考项目（`win11React`、`daedalOS`、`react-finder`、`data-table` 等）仅用于调研、交互对照与视觉参考，**绝对只读，严禁修改其中的任何源码、配置、资源或依赖锁文件**（也不要对其进行格式化、重构或自动修复）。
- 严禁在 `packages/`、`apps/` 或 `scripts/` 中直接导入、引用 `reference/` 内的代码与静态资源。
- 如仅需在本地启动参考项目体验效果，应保持其工作区干净（安装依赖时优先使用 `npm ci` 等不改写锁文件的方式），且 `reference/` 已在根目录 `.gitignore` 中忽略，禁止将其纳入主仓库版本控制。

### 4. Core 维护范围
- Win Explorer 独立维护 `packages/core`。修改前先查 [Core 上游实现与本地扩展对照表](docs/specs/CORE-UPSTREAM-DIFF.md)，按本次涉及的行为确定范围。沿用上游的部分默认保持稳定，优先使用已有接口解决需求。
- 同一文件可以同时包含上游逻辑和本地扩展。修改时只追踪相关函数、状态和调用方，避免顺带重写无关部分。新增或改变本地行为时，同步更新对照表中的原因和验证入口，补充或更新相关测试。

### 5. LUBAN 文件管理器开发约束（R1～R10）
改动 `packages/luban-explorer` 或 `packages/ui/src/components/luban/` 前，须先阅读 `.agents/skills/luban-dev-sop/SKILL.md`（涉及视觉还原时配合 `luban-visual-alignment-sop`）。以下 10 条规则源于 [LUBAN 架构审查定稿](docs/research/LUBAN-ARCHITECTURE-REVIEW-FINAL.md)，须严格遵守：

- **R1 组件不直接调用 store 的导航和写操作**：`packages/luban-explorer/src/components/**` 中不得直接调用 `storeApi.getState()` 的 `refresh`、`goBack`、`goForward`、`deleteItems`、`paste`、`rename`、`move`、`copy`、`createFile`、`createDirectory`，统一改为 `useExplorerCommand(name).run(ctx)`。确需例外（如地址栏输入跳转）的，须写入 `packages/luban-explorer/src/commands/README.md` 的例外清单。
- **R2 显示条目来源唯一**：列表视图、状态栏、预览面板、键盘导航、全选和连选都从 `useDisplayedItems()` 读取。新增筛选模式（标签、搜索、收藏等）只能扩展该 Hook，不在组件里分散写 `if (某某模式)`。
- **R3 扩展条目单独处理选区**：显示的条目不在 core 当前目录中时，全选、鼠标/键盘连选和选区汇总都须按屏幕显示顺序与条目集合计算。对这些条目执行写入操作前，须有测试证明操作目标与屏幕选中项一致。
- **R4 错误只有一个出口**：所有异步失败都经过 `reportError(error, { operation, ... })`，禁止用 `.catch(() => {})` 或 `.catch(() => setX([]))` 吞错。新增 `operation` 时，同步在 `errors/messages.ts` 补文案，并决定是否加入 `INLINE_OPERATIONS`（已在界面原位提示、不再弹轻提示）。
- **R5 写入后通过通用信号解耦刷新**：核心层只负责在文件操作成功后发出通用变更信号（`mutationSeq`），不得写死假设标签、磁盘等可选扩展必然存在。各可选扩展模块自行按需监听 `mutationSeq` 或在写入成功后调用 core 的 `invalidate`，不要在组件里另存一份临时覆盖数据。
- **R6 读取扩展元数据走有类型函数**：读取 `FileItem.meta` 只能通过 `getLubanMeta()` 这类工具函数，业务代码里不写 `item.meta as 某类型`。
- **R7 按职责和更新频率拆分 Context 与组件**：视图与面板开关、标签、传输等共享状态分别放入独立 Context。仅在侧边栏使用的磁盘列表由侧边栏内部 Hook 管理。当单个组件或 Hook 承担多类职责且明显偏长时，先拆分再继续加功能（不设死板的字段数或行数红线）。
- **R8 未实现协议明确标记或延后导出**：属于后续里程碑的未实现协议（如 P3 的 `transfers`、`archive`、`share`），须标注 `@experimental` 注明正式实现前可能调整，或等对应里程碑开工再导出。修改已导出类型时，同步记录到当前里程碑验收文档。
- **R9 两套风格的 UI 检查保持对称**：在 `packages/ui/src/components/win11/` 或 `packages/ui/src/components/luban/` 组合新的基础组件时，须同步登记对应风格 `theme.css` 的 `@source` 和 `scripts/check-ui-treeshake.mjs` 的对应白名单。
- **R10 关键交互补真实浏览器测试**：LUBAN 新增涉及真实布局、滚动、焦点或跨组件主流程的交互时，至少补一条 `e2e/luban-*.mjs` 用例在真实浏览器中覆盖主流程。纯逻辑或简单表单弹窗仍以 jsdom 单元测试为主。

### 6. 代码风格与静态扫描约束
- **禁止使用 `void` 表达式规避静态检查**：不得写 `void asyncFn()` / `void promise.then(...)` 来忽略 Promise 返回值，也不得写 `void dep;` 来凑 `useEffect` / `useMemo` 依赖数组（容易触发 SonarQube / ESLint `no-void` 等代码扫描告警且降低可读性）。
  - 在 `useEffect` 中发起异步请求时，优先定义具名 `async function` 并用 `try / catch` 完整处理异常后直接调用；
  - 确需额外信号变量（如 `mutationSeq`）触发副作用重跑时，通过针对性的 `biome-ignore` 注释说明业务意图，而不是写无意义的 `void` 语句。
- **按需拆分组件和 Hook**。把相关的状态、操作和计算放在一起，方便读者顺着代码理解整个流程。只有在逻辑有独立职责、需要管理复杂的生命周期、有实际复用需求或能带来明确的性能收益时，才考虑拆分。避免单纯为了缩短函数或文件而增加抽象层次。
- **内部实现按职责命名，对外 API 保留产品前缀**。文件管理器内部的组件、Context、Hook、类型、函数、变量和常量使用通用名称，如 `TagFilterState`、`isHiddenItem`。跨区域复用的内部 Hook 统一使用 `useExplorer*` 前缀，如 `useExplorerAdapter`。对外公开的产品组件、类型和函数保留产品标识，如 `LubanFileExplorer`、`LubanTagItem`、`getLubanMeta`。内部引用公开 API 或 UI Kit 组件时沿用原名，无需另起别名。

---

## 三、样式、主题令牌与图标规范

### 1. Tailwind CSS v4 隔离与书写规范
- 所有工具类强制使用 `we:` 前缀（`@import "tailwindcss/utilities.css" prefix(we)`），且关闭全局 Preflight，仅在 `.we-root` 内局部重置，严禁污染宿主 `:root`。
- **变体顺序**：严格遵循 Tailwind v4 规范，将 `we:` 置于最前（如 `we:hover:bg-we-subtle-hover`、`we:active:bg-we-subtle-active`、`we:placeholder:text-we-tertiary`）。
- 优先使用 `packages/ui/src/styles/win11/theme.css` 中 `@theme inline` 注册的语义类（如 `we:bg-we-content`、`we:text-we-secondary`、`we:border-we-border-divider`、`we:rounded-we-control`），减少方括号任意值；Win11 微立体边框与双层键盘焦点环统一复用 `.we-control-elevation` 与 `.we-focus-ring`。

### 2. 官方 Design Tokens 溯源要求
- Win11 浅色/深色语义色值以微软官方 WinUI 3 运行时源码 `microsoft/microsoft-ui-xaml` 的 `controls/dev/CommonStyles/Common_themeresources_any.xaml` 为权威基准；非 XAML 直出的 Web 端适配项（如 Mica 渐变模拟、内容区底板、框选矩形）必须在 `theme.css` 注释中明确标明。
- 圆角遵循微软两级几何规范：`ControlCornerRadius = 4px`（`--we-radius-control`）、`OverlayCornerRadius = 8px`（`--we-radius-overlay`）。

### 3. 图标与字体规范
- 文件与目录图标：统一使用 `packages/ui/src/icons/` 下的 26 个本地离线矢量 `.svg`，由 `<FileIcon />` 渲染。
- 界面操作图标：直接使用 `@fluentui/react-icons` 原生组件（零二次封装）。
- 字体：使用系统字体栈 `"Segoe UI Variable", "Segoe UI", system-ui, ...`，不随包分发微软受版权保护的字体文件。

---

## 四、Playground 与日常开发命令

- **Playground 路由约定**：`apps/playground` 为多示例聚合导航站（Hash 路由）。新增示例页面时，在 `apps/playground/src/pages/` 新增组件并登记到 `apps/playground/src/routes.ts` 的 `DEMO_ROUTES` 即可自动出现在首页导航。
- **局域网调试**：`apps/playground/vite.config.ts` 已开启 `host: true`，`pnpm dev` 默认监听 `0.0.0.0:5178`。
- **常用校验命令**（修改代码后提交前务必通过）：
  ```sh
  pnpm build                                # Turborepo 全量构建（含 Tailwind v4 隔离 CSS）
  pnpm typecheck                            # 全局 TypeScript 严格类型检查
  pnpm test                                 # 运行 Vitest 单元测试
  pnpm exec biome check packages apps       # 代码规范与格式校验（只查 packages 与 apps；根目录 `pnpm check` 会检查全仓库）
  pnpm test:e2e                             # 端到端测试（需先 build，脚本会自动启动 Playground 预览）
  ```
- **CI**：`.github/workflows/ci.yml` 在每个 PR 和推送到 `master` 时运行上面这些命令以及 `pnpm check:treeshake`；Node 版本以根目录 `.nvmrc` 为准。
- **测试环境**：file-explorer 的 jsdom 环境在 `vitest.config.ts` 中统一声明，新测试文件不用再写 `// @vitest-environment jsdom`。

---

## 五、协作与语言规范

- 文档、代码注释、Commit Message 及沟通说明一律使用**简体中文**（代码标识符遵循 TypeScript/React 常规英文命名）。
- **Commit Message 标题写法（尤其是修复与质量整改类提交）**：保持 `type(scope): 标题` 的常规前缀，标题用**平实直白的简体中文**直接说清“**什么场景下解决了什么问题**”或“**改动带来的实际效果**”，让没读过源码的人看 `git log` 也能一眼看懂；避免堆砌抽象工程黑话，也不要只写内部函数名或变量名。
  - 推荐：`fix(core): 切换盘符时锁定原位置适配器，避免批量操作错改其他盘`、`fix(file-explorer): 框选拖到容器外松手后自动复位标记，避免下次单击空白失效`
  - 避免：`fix(core): 修复 runOperation 中 adapterFor 读取问题`、`fix(file-explorer): 修正 justDraggedRef 状态残留`
- **技术文档写作风格**：编写或修改架构文档、组件说明、使用指南与 API 文档时，采用平实自然的简体中文表达（参考 React 中文文档 `zh-hans.react.dev` 风格），讲清“为什么”和运转过程，避免工程黑话、汇报腔与生硬直译；具体步骤与用语对照表遵循 `zh-tech-docs-sop` Skill。
- **日常对话与改动说明同样遵循自然中文**：不仅限文档和提交标题，日常对话回复、问题分析、改动说明与代码注释一律使用平实直白的简体中文。避免工程黑话、汇报腔与词不达意的简称（例如写内存缓存就说“写入缓存 / 更新状态”而不是“落盘”，说“正在执行的 / 未完成的”而不是“在途”，说“标记为过期”而不是“标脏”），像面对面和同事讲清原理一样表达。
- **AI 提出代码问题时**：遵循 [验证 SOP](.agents/skills/bug-investigation/SKILL.md)，说明证据等级、复核步骤、实际影响和未验证范围。Core 复核入口见 [已知问题](docs/research/CORE-KNOWN-ISSUES.md)。
- **故障修复策略按需选择（不擅自打补丁或大改）**：排查到非单点缺陷（存在同类隐患、跨模块状态不一致或异步生命周期边界问题）时，须遵循 `bug-investigation` Skill 先讲清根因与影响面，再同时给出**局部最小修补**与**系统性根因修复**两套方案及推荐，由用户按当前进度和需求拍板后再动手改代码。
- **文档归类与唯一维护原则（禁止重复打钩）**：
  - `docs/ROADMAP.md`：只管全局范围、技术选型与里程碑（M1~M6）总表状态；**不重复维护**正在进行中里程碑的每日细项勾选，只在里程碑启动、范围变更或结束归档时更新。
  - `docs/plans/M<n>-<slug>.md`：**日常开发唯一频繁打钩的进度表**；只写分批技术拆解、涉及文件与开发进度，里程碑结束后冻结归档。
  - `docs/acceptance/M<n>-<slug>.md`：与 `plans/` 同名配对；只写用户视角的交互/视觉/工程验收标准与结论记录，不写代码实现细节，仅在分批交付或里程碑收尾验收时勾选。
  - `docs/specs/`：存放长期演进的接口协议与资产规范；凡对外接口或架构决策发生变更，须同步更新对应 `specs/` 文档与当前里程碑验收标准中的说明。
  - `docs/research/`：存放前期一次性调研与评审笔记，默认只读归档。
- **里程碑标准开发流程（开工 → 分批推进 → 验收确认 → 收尾归档）**：
  1. **开工建档**：启动新里程碑前，先在 `docs/acceptance/` 与 `docs/plans/` 建立同名配对文档，并在 `docs/ROADMAP.md` 挂上链接与「进行中」状态。
  2. **分批推进**：每批开始前对齐关键设计细节；完成后通过全量校验命令，并更新 `docs/plans/` 进度与涉及的 `docs/specs/` 协议文档。
  3. **验收确认**：对照 `docs/acceptance/` 逐项核对交互、对比页视觉与工程质量（含必要时的 `pnpm visual:audit --scope m<n>`），填写验收结论表。
  4. **收尾归档**：全部验收通过后，更新 `docs/ROADMAP.md` 里程碑状态与对应 P0~P2 需求项，冻结该里程碑计划文档。
- `.agents/`（Skill 与插件配置）纳入版本控制，统一管理；只读目录 `reference/` 不要纳入版本控制。
