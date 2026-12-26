---
name: milestone-sop
description: >-
  Win Explorer 项目的文档归类规范与里程碑标准开发 SOP。在开启新里程碑、拆解或推进里程碑批次、
  核对项目进度、组织或迁移 docs/ 文档、以及执行里程碑验收与收尾归档时使用。
---

# Win Explorer 里程碑开发与文档归类 SOP

本 Skill 定义 `win-explorer` 仓库从里程碑开工到收尾归档的标准化作业流程，确保文档按类归档、进度只有一处维护，避免重复打钩。

## 一、文档目录归类与唯一维护原则

| 路径 | 分类职责 | 更新时机 | 禁止事项 |
| :--- | :--- | :--- | :--- |
| `docs/ROADMAP.md` | 全局定位、技术选型、M1~M6 里程碑状态总表与入口导航 | 里程碑开启、重大范围调整、里程碑结束归档 | 禁止与 `plans/` 重复维护日常细项勾选框 |
| `docs/plans/M<n>-<slug>.md` | 里程碑分批开发拆解、涉及文件与**日常开发进度** | 每完成一个开发子项/批次立即更新 | 不写用户视角的验收结论；里程碑结束后冻结归档 |
| `docs/acceptance/M<n>-<slug>.md` | 用户视角功能验收、视觉对比验收、工程质量验收与结论记录 | 开工前定稿，批次交付或收尾验收时勾选确认 | 不写装包、建文件、分批等代码实现细节 |
| `docs/specs/` | 长期协议与资产规范（如 `ADAPTER-SPEC.md`、`API-DRAFT.md`、`ASSETS-INVENTORY.md`） | 对外 Props/接口/图标资产变更时同步更新 | 不放一次性调研或临时进度 |
| `docs/research/` | 前期架构评审、参考库调研等一次性文档 | 仅新增归档，不随日常迭代修改 | 不作为当前有效契约引用 |
| `docs/measurements/` | 真机基准截图、控件树与像素测量数据 | 仅在补充真机测量基准时更新 | 路径被 `scripts/` 引用，禁止随意移动 |

> 命名铁律：`plans/` 与 `acceptance/` 下的里程碑文档必须**同名配对**（如 `M1-browsing.md`、`M2-selection.md`）。

## 二、标准四步作业流（SOP）

### 阶段 1：里程碑开工（Start）
1. 阅读 `AGENTS.md`、`docs/ROADMAP.md` 及相关的 `docs/specs/` 文档，确认本里程碑范围边界与前置依赖。
2. 新建或对齐验收文档 `docs/acceptance/M<n>-<slug>.md`（使用下方模板），明确：
   - 本里程碑总目标与“明确不在范围内”的边界；
   - 按功能点拆分的验收项（可肉眼/手动/自动化核对）；
   - 需要对照的真机基准截图清单与工程校验项。
3. 新建实施计划 `docs/plans/M<n>-<slug>.md`（使用下方模板），将工作拆分为 2~4 个可独立验证的批次，并与用户对齐关键设计决策。
4. 在 `docs/ROADMAP.md` 的里程碑总表中将该里程碑状态标为「进行中」，挂上 `plans/` 与 `acceptance/` 链接。

### 阶段 2：分批实施（Execute）
每个批次按固定节奏执行：
1. **开工对齐**：先读当前批次涉及的源码与 `docs/specs/` 契约；如有对外 API、状态归属或交互决策变更，先与用户确认。
2. **编码与测试**：遵循 `AGENTS.md` 三层 UI 分层与 Tailwind v4 `we:` 前缀规范，补充对应单元测试或交互测试。
3. **批次校验**：执行仓库标准校验命令并全部通过：
   ```sh
   pnpm build
   pnpm typecheck
   pnpm test
   pnpm exec biome check packages apps
   ```
4. **单点同步文档**：
   - 勾选 `docs/plans/M<n>-<slug>.md` 中本批次的完成项；
   - 若本批次修改了对外 API、适配器协议或资源清单，同步更新 `docs/specs/` 对应文档，并核对 `docs/acceptance/M<n>-<slug>.md` 是否存在说明不一致（避免滞后）；
   - 本阶段**不需要**改动 `docs/ROADMAP.md`。

### 阶段 3：里程碑验收（Verify）
所有开发批次完成后进入验收：
1. **交互验收**：按 `docs/acceptance/M<n>-<slug>.md` 逐项验证 Playground 功能表现（含边界状态与多实例隔离）。
2. **视觉回归**：按 `visual-alignment-sop` 运行 `pnpm visual:audit --scope m<n>` 基于真组件对比页 `#/compare` 生成三联对比图并完成自检修复（旧版 `#/measure` 仅作备份；只修结构/布局、明显缺陷与核心交互色，不强刷 0% 差异）：
   ```sh
   pnpm visual:audit --scope m<n>
   ```
3. **工程终检**：再次完整通过 `build` / `typecheck` / `test` / `biome`。
4. **填写结论**：在 `docs/acceptance/M<n>-<slug>.md` 中逐项勾选并更新「验收结论记录」表格为「通过」。

### 阶段 4：里程碑收尾归档（Close）
1. 在 `docs/ROADMAP.md` 中：
   - 将里程碑总表中本里程碑状态更新为「已完成」；
   - 勾选对应归属的 P0 ~ P2 原始需求条目（若已全部满足）。
2. 冻结 `docs/plans/M<n>-<slug>.md`（不再追加新需求；后续遗留项转入下个里程碑或独立记录）。
3. 核查 `git status`，确保没有把只读目录 `reference/`、构建产物等不该提交的文件加入暂存区（`.agents/` 需要纳入版本控制）。

## 三、标准文档模板

### 1. 实施计划模板（`docs/plans/M<n>-<slug>.md`）
```markdown
# M<n> 实施计划：<里程碑主题>

> **关联验收文档**：[docs/acceptance/M<n>-<slug>.md](../acceptance/M<n>-<slug>.md)  
> **关联路线图**：[docs/ROADMAP.md](../ROADMAP.md)  
> **执行方式**：分 <K> 批推进，每批完成后跑全量校验并更新本清单进度。

## 第一批：<批次名称>（对应 M<n>-x）
- [ ] **1.1 <具体开发步骤>**：<涉及包/文件与关键约束>
- [ ] **1.2 批次校验与进度同步**：补充单测，跑通 `build / typecheck / test / biome`。
```

### 2. 验收清单模板（`docs/acceptance/M<n>-<slug>.md`）
```markdown
# M<n> 验收文档：<里程碑主题>

> **所属里程碑**：M<n>（对应 `docs/ROADMAP.md` 中相关需求）  
> **关联实施计划**：[docs/plans/M<n>-<slug>.md](../plans/M<n>-<slug>.md)

## 一、总目标与范围边界
### 1. 总目标
### 2. 明确不在本里程碑范围内

## 二、分功能点验收清单
### M<n>-1 <功能点名称>
- **目标**：
- **验收项**：
  - [ ] <用户可感知行为或可验证结果>

## 三、视觉对齐验收（`#/compare` 与自动化视觉检查）
- [ ] `<基准截图名>.png`：<核对要点>

## 四、工程与自动化验收
- [ ] `pnpm build` / `pnpm typecheck` / `pnpm test` / `pnpm exec biome check packages apps`
- [ ] `pnpm visual:audit --scope m<n>`（涉及视觉改动时）

## 五、验收结论记录
| 检查维度 | 结果（待验收 / 通过 / 需修改） | 备注 |
| :--- | :--- | :--- |
| 功能与交互 | 待验收 | |
| 视觉对齐 | 待验收 | |
| 工程质量 | 待验收 | |
```

## 四、进度查询自检规则
当用户询问“项目进展到哪里了”或准备续接开发时：
1. 先读 `docs/ROADMAP.md` 总表定位当前处于哪个里程碑；
2. 再读当前里程碑对应的 `docs/plans/M<n>-<slug>.md` 查看最新批次勾选情况，并以实际代码与 `git log` 交叉核验；
3. 若发现 `specs/` 变更导致 `acceptance/` 说明未同步，先指出差异并在获得同意后更新。
