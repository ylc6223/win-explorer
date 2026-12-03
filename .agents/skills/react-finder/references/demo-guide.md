# 按需求查找示例

[在线画廊](https://marimo-team.github.io/react-finder/)；[固定提交的示例源码](https://github.com/marimo-team/react-finder/tree/1b6f717c8a3a6460235a5dbc09b629072dd7797a/demo/demos)。以下路径相对于仓库根目录，只加载当前任务相关文件。

| 需求                 | 源码路径                         | 关键机制                                             |
| -------------------- | -------------------------------- | ---------------------------------------------------- |
| 基础列表             | demo/demos/01-minimal.tsx        | Finder → List → Item                                 |
| 工具栏、重命名、确认 | demo/demos/02-with-toolbar.tsx   | action、isEditing、trigger 模式                      |
| 网格                 | demo/demos/03-grid-view.tsx      | layout="grid"，虚拟与普通布局                        |
| 表格排序             | demo/demos/04-table-view.tsx     | Header/Column/Body/Item/Cell，allowsSorting          |
| 树与列表联动         | demo/demos/05-tree-view.tsx      | 共享 Finder，navigateOnSelect，Button slot="chevron" |
| 文件选择器           | demo/demos/06-file-picker.tsx    | single 选择，候选项仅 file，onOpen 与 Choose         |
| 搜索                 | demo/demos/07-search.tsx         | SearchInput + Input，区分 searching/空/无结果        |
| 多位置、本地目录     | demo/demos/08-multi-location.tsx | Locations/LocationItem、rootPath、共享 VirtualFS     |
| 右键菜单、预览       | demo/demos/09-context-menu.tsx   | target、Preview read/render prop                     |
| 拖放与跨面板复制     | demo/demos/10-drag-and-drop.tsx  | DropZone、dragAndDrop、外部 store 与显式复制         |
| 组合、分页、状态栏   | demo/demos/11-kitchen-sink.tsx   | State.hasMore + loadMore，多视图切换                 |

## 源码确认的接入细节

- 排序列 id 使用 name、size、modifiedAt、kind，并设置 allowsSorting；不假定自定义列可排序。
- 虚拟列表/树的示例用 layoutOptions.rowSize；表格用 rowHeight/headingHeight；网格用 RAC Size 构造 minItemSize/minSpace。不要混用参数。
- 虚拟集合自身是有界高度的 overflow:auto 容器；flex/grid 祖先通常需要 min-height:0。虚拟表格 Item 的 width/height 使用 inherit。
- 虚拟化减少 DOM，RAC 仍构建整个集合模型；大目录结合 cursor 分页。kitchen sink 中 MemoryAdapter pageSize 与 loadMore 演示了这个组合。
- 跨 Finder 复制要显式实现：demo 10 通过 onDropFromOtherFinder 和 finderId 查源 adapter，stat/readFile 后调用目标 store.upload；该示例跳过目录，不表示递归目录复制已支持。
- 自定义 onUpload 要真正写入。demo 10 调用 store.getState().upload；只显示日志不构成上传完成。
- 删除确认用 DialogTrigger 包住 `Finder.Button action="delete" trigger`，再由弹窗内 action 执行。若产品要求所有删除均确认，需同时考虑快捷键和菜单入口，工具栏弹窗不能代表全部入口已覆盖。
- 私有辅助文件位于 demo/shared/Breadcrumbs.tsx、styles.ts、Icon.tsx、seed.ts。按需移植机制，移除 DemoWrapper 并映射应用 token，不复制整个画廊。

## 获取与运行

优先读取已有本地 checkout；没有时克隆仓库或获取上述固定提交文件。不要依赖创建 skill 时机器上的绝对路径。

源码开发预览为 pnpm dev，默认 `/demo/` 路径。运行前查看 package.json、锁文件和仓库指引，准备对应开发环境。消费项目仍使用自身检查命令。
