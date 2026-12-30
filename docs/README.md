# Win Explorer 文档入口

本目录存放 Win Explorer 的路线图、里程碑计划与验收清单、长期规范、交接导读、历史调研以及 Windows 11 实测基准数据。第一次翻看文档，或者不确定新文档该放在哪里，都可以从这里开始。

---

## 目录一览

| 路径 | 放什么 | 更新节奏 |
| :--- | :--- | :--- |
| [ROADMAP.md](./ROADMAP.md) | 项目定位、技术选型、V1 需求清单与 Win11 M1～M6 与 LUBAN P1～P3 里程碑状态总表 | 只在开启新里程碑、调整大范围或收尾归档时更新 |
| [FILE-EXPLORER-ARCHITECTURE.md](./FILE-EXPLORER-ARCHITECTURE.md) | `@win-explorer/file-explorer` 的整体分层、组件结构、数据流与样式隔离机制 | 架构发生较大调整时更新 |
| `plans/` | 各里程碑的分批实施计划与**日常开发进度**（唯一打钩处） | 每完成一个开发子项或批次时更新；里程碑结束后冻结 |
| `acceptance/` | 各里程碑的验收清单（用户视角的功能、视觉与工程检查及结论） | 里程碑开工前定稿，批次交付或收尾验收时勾选确认 |
| `specs/` | 长期有效的协议、API 草案、交互/视觉/性能标准与资源清单 | 对外接口、约定或资产变化时同步更新 |
| `handover/` | 项目交接与上手导读，帮助新接手的开发者快速熟悉仓库 | 随交接阶段补充或修订 |
| `research/` | 前期调研、各阶段代码审查清单、健康检查与专项排查报告 | 只新增归档，不随日常开发改写，也不作为当前接口契约 |
| `measurements/` | Windows 11 实测基准截图、控件树（UIA）与像素测量数据 | 仅补充真机基准时更新；**路径被自动化脚本引用，不要随意移动** |

> 约束：`plans/` 和 `acceptance/` 下的里程碑文档必须同名配对（例如 `M1-browsing.md`、`M2-selection.md`）。

---

## 按场景快速查找

- **接入或维护 LUBAN 文件管理器**。先看[包使用说明](../packages/luban-explorer/README.md)和[组件与适配器规范](specs/LUBAN-EXPLORER-SPEC.md)。开发进度见 [P1 基础浏览](plans/P1-foundation-browsing.md)和 [P2 分栏与目录操作](plans/P2-columns-actions-properties.md)。

- **复核 AI 提出的代码问题**：查看[标准验证流程](../.agents/skills/bug-investigation/SKILL.md)和 [Core 五个可复现实验](research/CORE-KNOWN-ISSUES.md)。

- **想先了解项目全貌和代码怎么组织**：先读 [ROADMAP.md](./ROADMAP.md)，再读 [handover/01-global-map.md](./handover/01-global-map.md) 和 [FILE-EXPLORER-ARCHITECTURE.md](./FILE-EXPLORER-ARCHITECTURE.md)。
- **想看当前开发到哪一步、接下来做什么**：在 [ROADMAP.md](./ROADMAP.md) 的总表里看各里程碑状态，再到对应 `plans/` 文档看详细批次进度。
- **想接入或扩展数据源与组件接口**：看 `specs/` 目录，重点关注 [ADAPTER-SPEC.md](./specs/ADAPTER-SPEC.md) 和 [API-DRAFT.md](./specs/API-DRAFT.md)。
- **想核对交互手感、视觉还原或页面流畅度**：看 [INTERACTION-CHECKLIST.md](./specs/INTERACTION-CHECKLIST.md)、[VISUAL-BASELINE-GUIDE.md](./specs/VISUAL-BASELINE-GUIDE.md) 和 [EXPLORER-PERFORMANCE.md](./specs/EXPLORER-PERFORMANCE.md)。

---

## 各目录文件索引

### `plans/` 与 `acceptance/`（里程碑计划与验收）

| 里程碑 | 实施计划（开发进度） | 验收文档（交付标准） |
| :--- | :--- | :--- |
| M1 能浏览 | [plans/M1-browsing.md](./plans/M1-browsing.md) | [acceptance/M1-browsing.md](./acceptance/M1-browsing.md) |
| M2 能选中 | [plans/M2-selection.md](./plans/M2-selection.md) | [acceptance/M2-selection.md](./acceptance/M2-selection.md) |
| M3 能操作 | [plans/M3-operations.md](./plans/M3-operations.md) | [acceptance/M3-operations.md](./acceptance/M3-operations.md) |
| M4 导航完整 | [plans/M4-navigation.md](./plans/M4-navigation.md) | [acceptance/M4-navigation.md](./acceptance/M4-navigation.md) |
| M4.1 窗口交互与自适应 | [plans/M4.1-window-resize.md](./plans/M4.1-window-resize.md) | [acceptance/M4.1-window-resize.md](./acceptance/M4.1-window-resize.md) |

### `specs/`（长期规范与契约）

- [ADAPTER-SPEC.md](./specs/ADAPTER-SPEC.md)：`FileSystemAdapter` 接口与核心数据协议。
- [API-DRAFT.md](./specs/API-DRAFT.md)：`<FileExplorer />` 对外 Props、事件与 ref 约定草案。
- [ASSETS-INVENTORY.md](./specs/ASSETS-INVENTORY.md)：图标与字体资源清单。
- [CORE-CACHE-SYNC.md](./specs/CORE-CACHE-SYNC.md)：核心引擎缓存同步与多盘隔离机制。
- [CORE-UPSTREAM-DIFF.md](./specs/CORE-UPSTREAM-DIFF.md)：`@win-explorer/core` 上游实现与本地扩展对照表。
- [INTERACTION-CHECKLIST.md](./specs/INTERACTION-CHECKLIST.md)：与 Windows 11 资源管理器的交互对照清单。
- [WINDOW-FRAME.md](./specs/WINDOW-FRAME.md) 介绍如何让窗口支持移动、拉伸和还原。
- [VISUAL-BASELINE-GUIDE.md](./specs/VISUAL-BASELINE-GUIDE.md)：视觉参照物分层、验收边界与补图指南。
- [EXPLORER-PERFORMANCE.md](./specs/EXPLORER-PERFORMANCE.md)：文件管理器流畅度验收清单。

### `handover/`（项目交接与上手导读）

- [01-global-map.md](./handover/01-global-map.md)：第一阶段交接导读，介绍仓库全局版图与优先阅读的核心文件。

### `research/`（历史调研与阶段审查归档）

- [ARCHITECTURE-REVIEW.md](./research/ARCHITECTURE-REVIEW.md)：前期方案评审与架构规划。
- [REFERENCE-ANALYSIS.md](./research/REFERENCE-ANALYSIS.md)：参考项目（`daedalOS`、`vite-file-explorer` 等）源码调研记录。
- [M1-HEALTH-CHECK-AND-GUIDE.md](./research/M1-HEALTH-CHECK-AND-GUIDE.md)：M1 阶段导读与质量检查报告。
- [M2-HEALTH-CHECK-AND-GUIDE.md](./research/M2-HEALTH-CHECK-AND-GUIDE.md)：M2 阶段导读与质量检查报告。
- [CODE-QUALITY-REVIEW-M2.md](./research/CODE-QUALITY-REVIEW-M2.md)：M2 阶段三包代码质量深度审查清单。
- [CODE-QUALITY-REVIEW-M3.md](./research/CODE-QUALITY-REVIEW-M3.md)：M3 阶段三包代码质量深度审查清单。
- [MARQUEE-FPS-ANALYSIS.md](./research/MARQUEE-FPS-ANALYSIS.md)：框选与滚动帧率排查及优化记录。
- [EXPLORER-PERFORMANCE-AUTOMATION.md](./research/EXPLORER-PERFORMANCE-AUTOMATION.md)：流畅度自动化测试执行说明。
- [TAKEOVER-REVIEW.md](./research/TAKEOVER-REVIEW.md)：2026-12 项目接管评审，包含问题清单、三类“多套实现”的统一方案与分批整改计划（M4.2 质量整改的依据）。

### `measurements/`（Windows 11 实测基准）

- [explorer-24h2/README.md](./measurements/explorer-24h2/README.md)：Windows 11 24H2 基准截图清单与目录说明，附带 `screenshots/`、`uia/`、`visual-baseline/`、`metrics.json`、`REPORT.md` 与 `TASK.md`。

---

## 新增文档放哪里

- **要开工一个新里程碑**：在 `plans/` 和 `acceptance/` 下同时新建同名文档，并在 [ROADMAP.md](./ROADMAP.md) 总表挂上链接。
- **记录长期有效的接口、机制或验收标准**：放进 `specs/`。
- **写面向新成员的模块导读**：放进 `handover/`。
- **记录一次性调研、代码评审或性能排查过程**：放进 `research/`。
- **更新完成后**：记得同步补充本页索引，让入口保持准确。
