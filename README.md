# Win Explorer

高保真 Windows 11 风格 Web 文件管理器组件库与通用 UI Kit（React + TypeScript Monorepo）。

## 仓库结构

```text
win-explorer/
├── packages/
│   ├── core/            # @win-explorer/core：纯 TS 数据协议、Adapter 接口、Mock/REST 适配器
│   ├── ui/              # @win-explorer/ui：Win11 UI Kit + Tailwind v4（we: 前缀隔离 + 根节点 CSS 变量）
│   └── file-explorer/   # @win-explorer/file-explorer：面向业务嵌入的 <FileExplorer /> 组件
├── apps/
│   └── playground/      # Vite 演示与调试环境
└── docs/
    ├── ROADMAP.md             # 全局路线图与里程碑总表
    ├── plans/                 # 里程碑实施计划（M<n>-<slug>.md，日常开发进度）
    ├── acceptance/            # 里程碑验收清单（与 plans/ 同名配对）
    ├── specs/                 # 长期协议与规范（ADAPTER-SPEC / API-DRAFT / ASSETS-INVENTORY）
    ├── research/              # 前期调研与评审归档（ARCHITECTURE-REVIEW / REFERENCE-ANALYSIS）
    └── measurements/          # Windows 11 24H2 实测基准截图、控件树与像素测量数据
```

## 常用命令

要求 Node.js >= 22，pnpm 10.26.2：

```sh
pnpm install        # 安装依赖
pnpm build          # 通过 Turborepo 构建所有包与编译隔离 CSS
pnpm dev            # 启动 playground（http://localhost:5178）
pnpm typecheck      # 全局 TypeScript 类型检查
pnpm test           # 运行 Vitest 单元测试
pnpm check          # 运行 Biome 代码规范与格式检查
pnpm check:write    # 自动修复 Biome 规范与格式问题
```

## 参考来源

- 交互对照：`daedalOS`（`/Users/jerry/Documents/ChatGPT/daedalOS`）、`vite-file-explorer`（`/Users/jerry/Documents/ChatGPT/vite-file-explorer`）
- 视觉与资源参考：`Win11React`、真实 Windows 11
