# @win-explorer/core

`@win-explorer/core` 是 Win Explorer 的文件管理核心引擎。它基于纯 TypeScript 与 `zustand/vanilla` 编写，不依赖 React 或任何浏览器 DOM API，既可以驱动 `<FileExplorer />`，也可以直接在纯 Node 环境或单元测试中独立运行。

本包由 Win Explorer 独立维护。修改前先查 [Core 上游实现与本地扩展对照表](../../docs/specs/CORE-UPSTREAM-DIFF.md)，了解哪些逻辑沿用 react-finder、哪些行为由本项目扩展，以及改动后要验证哪些场景。

## 一、模块组织结构

```mermaid
flowchart TD
    Root["@win-explorer/core（主入口 src/index.ts）"]
    MemEntry["@win-explorer/core/memory（子入口 src/memory.ts）"]

    subgraph StoreLayer["状态与缓存引擎（src/core/store/）"]
        Store["createFinderStore（按实例创建，无全局单例）"]
        StateCtx["state.ts / context.ts（状态树与按盘运行时上下文）"]
        CacheNav["cache.ts / navigation.ts（目录缓存、分页与历史栈）"]
        OpsDraft["operations.ts / draft.ts（文件读写管线与缓存草稿）"]
        SelectTree["selection.ts / tree.ts / view.ts / search.ts / clipboard.ts"]
        Store --> StateCtx
        Store --> CacheNav
        Store --> OpsDraft
        Store --> SelectTree
    end

    subgraph CoreUtils["协议与纯工具（src/core/）"]
        Types["types.ts / capabilities.ts / errors.ts（FileSystemAdapter 协议）"]
        Selectors["selectors.ts（排序过滤、面包屑与选中统计）"]
        PureUtils["path.ts / naming.ts / format.ts / fileType.ts / concurrency.ts"]
    end

    subgraph ActionLayer["动作与快捷键"]
        Actions["src/actions/actions.ts（标准动作注册表）"]
        Shortcuts["src/keyboard/shortcuts.ts（快捷键匹配）"]
    end

    subgraph AdapterLayer["适配器层（src/adapters/）"]
        ReadOnly["readOnly.ts（只读适配器包装器）"]
        Memory["memory/（VirtualFS、MemoryAdapter、浏览器存储持久化）"]
    end

    Root --> Store
    Root --> CoreUtils
    Root --> ActionLayer
    Root --> ReadOnly
    MemEntry --> Memory

    StoreLayer --> CoreUtils
    ActionLayer --> Store
    Memory -.实现.-> Types
    ReadOnly -.包装.-> Types
```

> **为什么把内存适配器拆成 `@win-explorer/core/memory` 子入口？**
> 业务项目对接真实后端时，只需要实现 `FileSystemAdapter` 接口，不会把演示用的内存文件系统打包进生产产物。

---

## 二、快速上手

每个文件管理器实例都通过 `createFinderStore` 独立创建，互不共享全局状态：

```ts
import { createFinderStore, selectChildren, selectSelectionSummary } from "@win-explorer/core";
import { MemoryAdapter } from "@win-explorer/core/memory";

const adapter = new MemoryAdapter({
  seed: {
    文档: { "方案.md": "# 需求说明" },
    "说明.txt": "Hello Win Explorer",
  },
});

const store = createFinderStore({ adapter });

// 浏览并进入目录
await store.getState().loadDirectory("/");
const items = selectChildren(store.getState(), "/");

// 单选并读取状态栏统计信息
store.getState().selectSingle("/说明.txt");
const summary = selectSelectionSummary(store.getState());
// { count: 1, allFiles: true, totalSize: 18 }

// 进入子目录与返回上一页
await store.getState().navigate("/文档");
await store.getState().goBack();

// 组件卸载或不再使用时释放监听与请求
store.destroy();
```

如需挂载多个位置（例如本地盘与云盘切换），将 `adapter` 替换为 `locations` 数组传入即可；多盘之间的缓存、写操作与变更监听会自动按 `locationId` 隔离。

---

## 三、源码目录速查

| 目录 / 文件 | 职责说明 |
| :--- | :--- |
| `src/index.ts` | 主入口：导出 Store、Selectors、标准动作、快捷键、协议类型与工具函数 |
| `src/memory.ts` | 子入口：按需导出 `MemoryAdapter`、`VirtualFS` 及 `localStorage` / `sessionStorage` 持久化工具 |
| `src/core/store/` | 按职责拆分的 Zustand 状态与动作模块（导航、缓存、文件读写、选择、树展开、搜索、剪贴板） |
| `src/core/types.ts` | `FileItem`、`FileSystemAdapter`、`Location` 等核心数据模型与适配器协议 |
| `src/core/selectors.ts` | 派生态查询（可见排序列表、面包屑、选中条目列表与选中统计） |
| `src/actions/actions.ts` | 面向菜单、命令栏与快捷键的标准动作定义（包含可用性判定） |
| `src/keyboard/shortcuts.ts` | 跨平台（Windows / macOS）快捷键解析与匹配 |
| `src/adapters/readOnly.ts` | 将任意适配器包装为只读适配器，屏蔽全部写入能力 |
| `tests/helpers/` | 测试辅助工具，可手动控制适配器请求的完成顺序和结果 |

---

## 四、开发命令

在仓库根目录或本包目录下均可运行：

```sh
pnpm --filter @win-explorer/core build       # tsup 打包 ESM 与类型声明
pnpm --filter @win-explorer/core typecheck   # TypeScript 严格类型检查
pnpm --filter @win-explorer/core test        # 运行全部 Vitest 单元测试
```

---

## 五、相关设计文档

- 适配器接口协议与接入示例：[docs/specs/ADAPTER-SPEC.md](../../docs/specs/ADAPTER-SPEC.md)
- 缓存同步与多盘隔离机制详解：[docs/specs/CORE-CACHE-SYNC.md](../../docs/specs/CORE-CACHE-SYNC.md)
