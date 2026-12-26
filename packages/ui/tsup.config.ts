import { defineConfig } from "tsup";

/**
 * 多入口 + 代码分割构建：
 * 每个组件、图标与工具模块各自输出为独立入口，公共代码自动抽成共享 chunk，
 * 主入口 index.js（Win11 封装层）和子路径 shadcn.js（全部 shadcn 组件）只做重新导出。配合 package.json 的 sideEffects 声明，
 * 业务方只导入 WinButton 时，打包工具可以整块跳过 recharts、next-themes 等未用到的模块。
 *
 * 不使用 bundle: false 的原因：源码使用 `@/` 路径别名，不经过打包时别名不会被改写，产物无法运行。
 */
export default defineConfig({
  entry: [
    "src/index.ts",
    "src/shadcn.ts",
    "src/luban.ts",
    "src/components/**/*.tsx",
    "src/icons/index.ts",
    "src/hooks/*.ts",
    "src/lib/*.ts",
    "!src/**/*.test.ts",
    "!src/**/*.test.tsx",
  ],
  format: ["esm"],
  dts: true,
  clean: true,
  sourcemap: true,
  splitting: true,
  treeshake: true,
  external: ["react", "react-dom"],
  loader: {
    ".svg": "dataurl",
  },
});
