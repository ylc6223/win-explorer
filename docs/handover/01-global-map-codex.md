# 接手 Win Explorer 的头两个小时

> 第一阶段 · 全局版图与核心文件筛选　｜　Codex · 2026-12-15

## 一、包级依赖关系

打开 Playground 的 `#/explorer`，进入「文档」，再双击「使用说明.md」。第一次双击让文件列表换了一批内容，第二次双击让窗口右上角出现一条文件信息。**这两次双击，恰好能看出这个仓库把哪些事交给了使用它的应用。**

- **进入文件夹**是文件管理器自带的行为。`file-explorer` 识别出你点的是目录，交给 `core` 切换路径、读取目录，再把结果显示出来。
- **打开普通文件**由应用决定。组件通过 `onOpenFile` 把文件信息交给应用。演示页选择显示提示，换成文档系统，同一个位置就可以接入预览器。
- **窗口和标签页**也由演示页组装。`ui` 提供窗口控件，演示页决定打开几个标签页，每个标签页里放一个 `<FileExplorer />`。

### 三个包怎样合作

`packages/file-explorer` 同时依赖 `packages/core` 和 `packages/ui`。后两者互不依赖，也都不依赖 `file-explorer`。以后接到一个需求，可以先判断它会改变什么。

| 如果需求是…… | 先看哪里 | 这个包管到哪一步 |
| --- | --- | --- |
| 按名称排序时，文件夹始终排在前面 | [packages/core](../../packages/core/package.json) | 管文件数据、目录缓存、浏览历史、选中项和操作规则，用纯 TypeScript 和 Zustand 实现，不依赖 React 或 DOM。 |
| 删除前先让用户确认，失败后告诉他哪些文件没删掉 | [packages/file-explorer](../../packages/file-explorer/package.json) | 把文件管理规则变成 React 界面和交互，决定何时调用核心层、何时询问用户、何时通知应用。 |
| 让所有对话框共用一套遮罩、圆角和深色背景 | [packages/ui](../../packages/ui/package.json) | 提供通用的 Win11 控件和主题，对话框本身无需知道用户正在删除文件还是处理重名。 |

### 外部应用从哪里引入

**嵌入完整组件**需要应用提供 React 和 React DOM 18 或更高版本。接入时找三个入口即可。

| 应用需要什么 | 从哪里引入 |
| --- | --- |
| 文件管理界面 | 从 `@win-explorer/file-explorer` 引入具名导出 `FileExplorer`。 |
| 组件样式 | 引入一次 `@win-explorer/file-explorer/styles.css`，它已经引用了 UI 包的基础样式。 |
| 文件数据 | 给组件传入必填的 `adapter`，也就是负责读写文件的对象。演示可用 `@win-explorer/core/memory` 的 `MemoryAdapter`，接后端时按 `@win-explorer/core` 的 `FileSystemAdapter` 接口实现，最少只需支持列出目录。 |

两个底层包也可以单独用。想自己画文件列表，可以从 `@win-explorer/core` 引入 `createFinderStore` 管理状态。只想复用窗口或按钮，可以从 `@win-explorer/ui` 引入控件，加载 `@win-explorer/ui/styles.css`，在 `.we-root` 容器内使用。

## 二、核心文件清单（15 个）

我会把有限的阅读时间留给能回答三个问题的文件。**数据存在哪里？用户操作由谁决定？换一种界面后，哪些行为应该保持不变？** 所以下面也选了一份测试，它把用户能观察到的行为写得比组件内部的分支更清楚。

### 核心层 · 数据和规则

| 文件 | 一句话职责 |
| --- | --- |
| [types.ts](../../packages/core/src/core/types.ts) | 约定一个文件包含哪些信息，以及数据源必须提供和可以选做的能力。 |
| [state.ts](../../packages/core/src/core/store/state.ts) | 列出单个实例记住的内容，包括当前路径、历史、选中项、排序规则和各目录的缓存。 |
| [createFinderStore.ts](../../packages/core/src/core/store/createFinderStore.ts) | 把状态与导航、选择、搜索、文件操作等功能组合成可独立启动和清理的状态容器（store）。 |
| [cache.ts](../../packages/core/src/core/store/cache.ts) | 决定何时复用已读目录、何时重新请求，并记录加载进度、结果和错误。 |
| [selectors.ts](../../packages/core/src/core/selectors.ts) | 根据目录缓存和当前设置，算出用户实际看到的文件顺序、面包屑和选中项统计。 |
| [operations.ts](../../packages/core/src/core/store/operations.ts) | 通过适配器执行新建、重命名、复制、移动和删除，按执行结果更新缓存。 |

### 业务层 · 从应用调用到用户操作

| 文件 | 一句话职责 |
| --- | --- |
| [ExplorerPage.tsx](../../apps/playground/src/pages/ExplorerPage.tsx)（示例应用） | 展示应用如何为多个标签页提供同一份文件数据，并自行决定打开文件后的行为。 |
| [index.tsx](../../packages/file-explorer/src/index.tsx) | 定义应用能传给 `FileExplorer` 的参数、能收到的通知，以及组件默认提供的界面。 |
| [FileExplorer.test.tsx](../../packages/file-explorer/tests/FileExplorer.test.tsx)（行为测试） | 用双击、切换视图和同时打开两个实例等场景，说明用户操作后哪些内容应该改变、哪些应该保留。 |
| [FinderStoreContext.tsx](../../packages/file-explorer/src/context/FinderStoreContext.tsx) | 为每个文件管理器实例创建独立的 store，让 React 组件订阅它，并在实例卸载时清理它。 |
| [ExplorerContent.tsx](../../packages/file-explorer/src/components/content/ExplorerContent.tsx) | 把同一份文件列表交给详细信息或大图标视图，并区分打开文件夹和打开普通文件两种行为。 |
| [ExplorerOperationsContext.tsx](../../packages/file-explorer/src/context/ExplorerOperationsContext.tsx) | 组织重命名校验、删除确认、粘贴冲突处理和操作结果提示。 |
| [DeleteConfirmDialog.tsx](../../packages/file-explorer/src/components/dialogs/DeleteConfirmDialog.tsx) | 根据待删项目的种类和数量组织提示文案，把用户的确认或取消交回调用方。 |

### UI 层 · 可复用的外观和控件

| 文件 | 一句话职责 |
| --- | --- |
| [WinDialog.tsx](../../packages/ui/src/components/win11/WinDialog.tsx) | 为不同用途的弹窗提供统一的遮罩、内容区、标题和底部操作区。 |
| [theme.css](../../packages/ui/src/styles/theme.css) | 在组件根容器内定义颜色、圆角、材质与明暗主题，让组件和宿主页面可以分别设置外观。 |

## 三、推荐阅读顺序（1～2 小时）

**第一小时，先看应用对用户承诺了什么。** 建议把演示页和源码并排放。遇到长文件，找到能回答当下问题的那一段就往下走。

1. **第 0～10 分钟，分清应用和组件。** 打开 [ExplorerPage.tsx](../../apps/playground/src/pages/ExplorerPage.tsx) → [index.tsx](../../packages/file-explorer/src/index.tsx)。先找到演示页放置 `<FileExplorer />` 的位置。假设明天要把它嵌进另一个系统，你能指出哪些东西会带过去，哪些需要新系统自己提供吗？
2. **第 10～25 分钟，跟着两次双击走。** 在 [FileExplorer.test.tsx](../../packages/file-explorer/tests/FileExplorer.test.tsx) 搜「双击普通文件」，再看 [ExplorerContent.tsx](../../packages/file-explorer/src/components/content/ExplorerContent.tsx) 和 [types.ts](../../packages/core/src/core/types.ts)。读到能解释开篇的两次双击为什么结果不同，就可以停。
3. **第 25～45 分钟，打开第二个标签页。** 从 [FinderStoreContext.tsx](../../packages/file-explorer/src/context/FinderStoreContext.tsx) 进入 [createFinderStore.ts](../../packages/core/src/core/store/createFinderStore.ts)，再看 [state.ts](../../packages/core/src/core/store/state.ts)。回头对照演示页，找出两个标签页共用的适配器和各自独立的浏览状态。
4. **第 45～60 分钟，按名称排序，再切到大图标。** 依次看 [cache.ts](../../packages/core/src/core/store/cache.ts) → [selectors.ts](../../packages/core/src/core/selectors.ts) → [ExplorerContent.tsx](../../packages/file-explorer/src/components/content/ExplorerContent.tsx)。试着解释为什么切换视图后顺序没变。最后在测试里搜「切换视图不丢失排序」核对自己的理解。

**第二小时，沿着一次删除操作看清三层分工。** 只读源码就能走完下面两步，无需实际删除文件。

5. **第 60～85 分钟，先看用户点了「取消」。** 依次打开 [DeleteConfirmDialog.tsx](../../packages/file-explorer/src/components/dialogs/DeleteConfirmDialog.tsx) → [WinDialog.tsx](../../packages/ui/src/components/win11/WinDialog.tsx) → [theme.css](../../packages/ui/src/styles/theme.css)。假如只改删除提示的文案、改所有对话框的布局、改全局主题色，你会分别打开哪个文件？
6. **第 85～110 分钟，再看用户点了「删除」。** 从 [ExplorerOperationsContext.tsx](../../packages/file-explorer/src/context/ExplorerOperationsContext.tsx) 的删除请求读到 [operations.ts](../../packages/core/src/core/store/operations.ts)。假设选了三个文件，只有两个删除成功。找出谁知道每个文件的结果，谁负责更新列表数据，谁把结果告诉用户。
7. **最后 10 分钟，合上源码试着讲一遍。** 如果产品明天要把演示数据换成公司网盘、双击文档时打开在线预览、保留现有的排序和深色主题，你会从哪里接入？回到第一部分核对答案。能说清哪些部分可以原样保留，就已经掌握了这个仓库最重要的边界。
