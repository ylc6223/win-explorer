# @win-explorer/luban-explorer

`@win-explorer/luban-explorer` 是 LUBAN 风格的 Web 文件管理器业务组件包。它把 `@win-explorer/core` 的文件系统状态引擎与 `@win-explorer/ui/luban` 的界面控件组合在一起，对外提供开箱即用的 `<LubanFileExplorer />` 组件。

阅读本文可以快速了解如何接入组件、源码各目录的分工，以及日常维护时应遵守的核心约定。

---

## 一、快速上手

每个 `<LubanFileExplorer />` 实例都会创建独立的 store 与上下文，同一页面可以同时挂载多个实例，互不影响。

```tsx
import { MemoryAdapter } from "@win-explorer/core/memory";
import { LubanFileExplorer, LubanWindow } from "@win-explorer/luban-explorer";
import "@win-explorer/luban-explorer/styles.css";

const adapter = new MemoryAdapter({
  seed: {
    文档: { "方案.md": "# 需求说明" },
    "说明.txt": "Hello LUBAN",
  },
});

// LubanWindow 提供标题栏。需要默认展开侧边栏时，显式传入 defaultSidebarOpen。
// 嵌入业务网页：直接渲染 <LubanFileExplorer /> 即可
export function Demo() {
  return (
    <div style={{ height: 640 }}>
      <LubanWindow title="文件管理">
        <LubanFileExplorer
          adapter={adapter}
          initialPath="/"
          defaultSidebarOpen
          onOpenFile={(item) => console.log("打开文件：", item.path)}
        />
      </LubanWindow>
    </div>
  );
}
```

> **提示**：`adapter` 仅在组件首次挂载时生效。如果业务上需要切换数据源或重置整个实例，请变更 `<LubanFileExplorer key={...} />` 的 `key`。

### 可选扩展能力（统一挂在 `adapter` 上）

`LubanFileExplorer` 只接收一个 `adapter` 参数（类型为 `LubanFileSystemAdapter = FileSystemAdapter & LubanExplorerAdapter`）：

- 基础浏览、搜索、排序、新建、重命名、复制/剪切/粘贴和删除由 `FileSystemAdapter` 标准方法驱动；
- 磁盘空间卡片（`drives`）、彩色标签（`tags`）、打开方式（`openWith`）、属性权限（`permissions`，编辑界面待接入）等 LUBAN 专属能力作为可选字段直接挂在同一个 `adapter` 上；未提供某项字段时，界面会自动隐藏或禁用相关入口。
- 业务接入时可以在自己实现的 Adapter 对象/类上直接实现这些方法；如果要把现成的 `FileSystemAdapter`（如 `MemoryAdapter`）和扩展能力拼在一起，可使用 `createLubanAdapter(baseAdapter, { drives, tags, ... })`。

标签默认只筛选当前目录。跨目录筛选还需要实现 `adapter.tags.listFilesByTag`。命令栏可通过 `renderCommandBarActions` 读取当前路径和选中条目并渲染业务按钮，见 [独立窗口示例](../../apps/playground/src/pages/LubanExplorerPage.tsx)。

提供 `adapter.tags.assign` 后，右键菜单会显示“标签…”。请在文件的 `meta.tagIds` 中返回完整的标签 ID 列表，组件会保留每个文件的其他标签。实现 `create`、`update` 或 `remove` 中任意一个方法后，侧栏会显示“所有标签”，弹窗只开放已提供的操作。只实现 `list` 时仍可使用只读筛选。

在“所有标签”里点击圆点或取色桶，可以直接选预设色，也可以拖动调色盘、输入 HEX（如 `#09F`、`#0099FF`）或修改 RGB 各项（0 到 255）。自定义颜色点“确定”后写入草稿，再点击“保存”提交。适配器需要保留预设色的 CSS 变量引用和自定义的 `#RRGGBB` 色值。

其中带有 `@experimental` 标记的协议（`transfers`、`archive`、`share`）属于后续里程碑的预览定义，正式实现前签名可能调整。

---

## 二、样式与作用域隔离

- 样式入口为 `@win-explorer/luban-explorer/styles.css`，所有 Tailwind 工具类统一带 `le:` 前缀，组件根节点包裹在 `.le-root` 容器内，不污染宿主页面的全局样式。
- 组件挂载后会通过 `LubanPortalProvider` 把右键菜单、下拉菜单和弹窗挂载到当前实例的 `.le-root` 内，避免多个实例或宿主主题互相干扰。

---

## 三、源码目录速查

| 目录 / 文件 | 职责说明 | 详细说明 |
| :--- | :--- | :--- |
| `src/index.ts` | 包主入口，导出 `LubanFileExplorer`、`LubanWindow`、`createLubanAdapter`、`getLubanMeta` 及对外协议类型 | — |
| `src/LubanFileExplorer.tsx` | 根组件，建立 `.le-root` 作用域与 Portal 容器，组装 `FinderProvider` 和 `ExplorerLayout` | — |
| `src/LubanWindow.tsx` | 可选窗口外壳，负责标题栏与窗口控制按钮 | — |
| `src/context/` | 实例级上下文层，按变化频率拆分核心数据、布局、扩展能力、事件、提示与命令弹窗 | [context/README.md](src/context/README.md) |
| `src/commands/` | 统一命令表，集中管理命令栏、右键菜单与快捷键共用的可用性判断和执行流程 | [commands/README.md](src/commands/README.md) |
| `src/hooks/` | 跨区域复用的交互 Hook（显示条目合并、焦点活跃态、键盘导航、框选、侧栏调宽、慢点重命名） | [hooks/README.md](src/hooks/README.md) |
| `src/errors/` | 统一错误出口、错误去重与中文提示文案映射 | [errors/README.md](src/errors/README.md) |
| `src/components/` | 界面区域组件，按 `title-bar`、`command-bar`、`navigation`、`sidebar`、`content`、`preview-pane`、`status-bar`、`dialogs` 分目录组织 | — |
| `src/types/` | 对外 Props、扩展适配器协议 `LubanExplorerAdapter` 与有类型的扩展元数据读取函数 `getLubanMeta` | — |
| `src/styles/` | 组件专属样式入口 `explorer.css` | — |
| `src/utils/` | 通用辅助函数（如可编辑节点判断 `dom.ts`） | — |

---

## 四、开发时的核心约定

在修改本包代码前，建议先了解以下几条关键边界：

1. **组件只走统一命令表**：业务组件不直接调用 store 的写操作和刷新/前进/后退，统一通过 `useExplorerCommand(name).run(ctx)` 触发（允许直接调用的少数例外记录在 [commands/README.md](src/commands/README.md)）。
2. **显示列表只有一份来源**：列表视图、状态栏、预览面板、键盘导航和选区计算都从 `useDisplayedItems()` 读取，避免在组件里各自判断目录/搜索/标签模式。
3. **错误统一上报**：所有异步失败都交给 `useExplorerError()`，不要用空 `.catch(() => {})` 吞掉异常。
4. **读取扩展元数据用工具函数**：读取 `FileItem.meta` 统一通过 `getLubanMeta(item)`，不在业务代码里手写类型断言。
5. **只消费 `@win-explorer/ui/luban`**：界面控件统一来自 `@win-explorer/ui/luban`，不直接引入 `@win-explorer/ui/shadcn`。

---

## 五、常用开发命令

在仓库根目录运行：

```sh
pnpm --filter @win-explorer/luban-explorer build      # 构建 ESM、类型声明与隔离 CSS
pnpm --filter @win-explorer/luban-explorer typecheck  # TypeScript 严格类型检查
pnpm --filter @win-explorer/luban-explorer test       # 运行单元测试
```
