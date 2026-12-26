import type { ActionContext, FinderConfig, FinderState } from "@win-explorer/core";

/**
 * 粘贴同名冲突请求参数（第三批/第四批弹窗直接复用）。
 */
export interface PasteConflictRequest {
  conflictNames: string[];
  mode: "copy" | "cut";
}

/**
 * 命令栏、右键菜单和快捷键共用的命令名。
 * 除 `copyPath` 只在界面层存在外，其余与 core 的 `finderActions` 同名。
 */
export type ExplorerCommandName =
  | "back"
  | "forward"
  | "up"
  | "refresh"
  | "open"
  | "newFile"
  | "newFolder"
  | "rename"
  | "delete"
  | "copy"
  | "cut"
  | "paste"
  | "copyPath"
  | "selectAll"
  | "clearSelection";

/** 一条命令：能不能执行（纯函数，可以放进 store 订阅里），以及怎么执行 */
export interface ExplorerCommand {
  isEnabled(state: FinderState, config: FinderConfig, ctx: ActionContext): boolean;
  run(ctx: ActionContext): unknown;
}

export type ExplorerCommandTable = Record<ExplorerCommandName, ExplorerCommand>;
