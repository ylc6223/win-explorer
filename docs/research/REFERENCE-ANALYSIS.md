# 参考项目分析备份：daedalOS 与 vite-file-explorer

本文档备份前期对参考项目的源码调研结论，供后续实现交互和视觉时快速查照。

## 一、daedalOS 文件资源管理器结构与耦合点

源码位置：`/Users/jerry/Documents/ChatGPT/daedalOS`

- **外层容器组件**：`components/apps/FileExplorer/index.tsx`（导航栏、地址栏、搜索栏、窗口级快捷键转发）。
- **核心列表引擎**：`components/system/Files/FileManager/index.tsx`（约 7100 行，覆盖图标/列表/详情三视图、框选、拖拽、右键菜单、原地重命名、状态栏、列宽调整）。

### 不直接搬代码而选择新建干净项目的原因
1. **文件系统强耦合 BrowserFS**：绑定私有 `browserfs.tgz`、`OverlayFS`、`HTTPRequest(fs.9p.json)`、`IndexedDB` 与 `Buffer`，难以直接对接后端 REST API / S3。
2. **进程与会话耦合**：属性弹窗、传输进度、多窗口、视图/列宽记忆全部走 `ProcessContext` + `SessionContext`，不适合多实例组件化嵌入。
3. **桌面逻辑混杂**：同时服务桌面、开始菜单和资源管理器，混杂 `.url` 快捷方式、压缩包挂载、IPFS 等业务无关逻辑。
4. **拖拽强耦合桌面网格**：`useDraggableEntries.ts` 基于原生 HTML5 `draggable` + `html-to-image` 截图预览 + 桌面图标坐标计算，新项目改用 `@dnd-kit/core` + 原生外部文件 Drop 更稳健。

## 二、vite-file-explorer 现状与定位

源码位置：`/Users/jerry/Documents/ChatGPT/vite-file-explorer`

- **概况**：共 167 个源码文件（65 个原样来自 daedalOS，87 个适配修改，15 个新增宿主文件），提供 `/files` 平铺模式与 `/files/window` 窗口模式。
- **可借鉴之处**：通过 `explorer:file-activate` 解耦了文件双击事件，通过 `.explorer-scope` 做了基础样式作用域隔离。
- **在新项目中的定位**：作为**交互行为对照组**保留，不直接在其上叠加业务开发；后续实现框选、键盘焦点、快捷键、原地重命名时，可随时启动对比交互手感。
