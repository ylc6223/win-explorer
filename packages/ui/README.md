# @win-explorer/ui

`@win-explorer/ui` 是 Win Explorer 的 Windows 11 风格桌面级 UI Kit。它不知道文件管理器的业务，只提供按钮、输入框、面包屑、菜单、弹窗、轻提示、窗口框架等控件，以及 26 个本地矢量文件图标。

包里有两层组件，分别从两个入口导出：

| 入口 | 内容 | 对应样式 |
| :--- | :--- | :--- |
| `@win-explorer/ui` | Win11 封装组件（`WinButton`、`WinDialog` 等）、`FileIcon`、Hooks、`cn`、主题类型 | `@win-explorer/ui/styles.css` |
| `@win-explorer/ui/shadcn` | shadcn/ui v4 的全部基础组件（`Switch`、`Table`、`NativeSelect` 等） | `@win-explorer/ui/shadcn.css` |

shadcn 组件不再从主入口导出。它们会随 shadcn CLI 升级改动 Props，放在子路径下可以让主入口的 API 保持稳定；只用 Win11 组件的项目也不必为几十个用不到的组件付出样式体积。

## 引入样式

所有组件都要放在带 `we-root` 类的容器里，主题和材质通过容器上的 `data-theme`、`data-material` 切换。

### 只用 Win11 组件

```ts
import "@win-explorer/ui/styles.css";
import { WinButton } from "@win-explorer/ui";
```

只用 `<FileExplorer />` 时写法不变，`@win-explorer/file-explorer/styles.css` 会自动带上 `styles.css`：

```ts
import "@win-explorer/file-explorer/styles.css";
```

### 还要用 shadcn 组件

在上面任意一种写法的基础上，再引入一份 `shadcn.css`：

```ts
import "@win-explorer/ui/styles.css"; // 或 @win-explorer/file-explorer/styles.css
import "@win-explorer/ui/shadcn.css";
import { Switch } from "@win-explorer/ui/shadcn";
```

`shadcn.css` 只包含 shadcn 组件用到的工具类，主题变量和 `.we-root` 的基础样式仍然来自 `styles.css`，所以两份要一起引入。

> **忘了引入 `shadcn.css` 不会报错。** 组件能正常渲染和交互，只是没有样式（或只有恰好和 Win11 组件重合的那部分样式）。看到 shadcn 组件“光秃秃”的，先检查这一行。

## 样式体积

| 文件 | 体积 | gzip 后 |
| :--- | ---: | ---: |
| `styles.css` | 约 56 KB | 约 9 KB |
| `shadcn.css` | 约 128 KB | 约 18 KB |

数据来自 M4.2 第五批的实测，以 `pnpm build` 后 `dist/` 中的实际文件为准。

## 开发约定

- `src/components/ui/` 是 shadcn CLI 生成的基础组件，**不要直接修改**；Win11 外观写在 `src/components/win11/` 的封装组件里。
- 业务包（如 `@win-explorer/file-explorer`）只从主入口引入 Win11 组件。`pnpm check:treeshake` 会检查只导入 `FileExplorer` 时，产物里没有混入子路径的 shadcn 组件。
- Win11 封装组件新组合一个 shadcn 基础组件时，要在 `src/styles/win11/theme.css` 的 `@source` 列表和 `scripts/check-ui-treeshake.mjs` 的 `WIN11_BASE_COMPONENTS` 中各补一行，否则这个基础组件的样式不会进入 `styles.css`。
