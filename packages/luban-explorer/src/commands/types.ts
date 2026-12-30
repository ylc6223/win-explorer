import type { ActionContext, FinderConfig, FinderState } from "@win-explorer/core";

/**
 * 粘贴或复制/移动同名冲突请求参数。
 */
export interface PasteConflictRequest {
  conflictNames: string[];
  mode: "copy" | "cut";
}

/**
 * “复制到 / 移动到”目标目录选择弹窗请求参数。
 */
export interface TransferTargetRequest {
  mode: "copy" | "move";
  sourcePaths: readonly string[];
}

/**
 * 扩展 core 的动作上下文，支持“打开方式”等界面命令传入附加参数。
 */
export interface ExplorerCommandContext extends ActionContext {
  optionId?: string;
}

/**
 * 命令栏、右键菜单和快捷键共用的命令名。
 * 除 `copyPath`、`copyTo`、`moveTo`、`openWith`、`openProperties` 外，其余与 core 的 `finderActions` 同名。
 */
export type ExplorerCommandName =
  | "back"
  | "forward"
  | "up"
  | "refresh"
  | "open"
  | "openWith"
  | "openProperties"
  | "newFile"
  | "newFolder"
  | "rename"
  | "delete"
  | "copy"
  | "cut"
  | "paste"
  | "copyTo"
  | "moveTo"
  | "copyPath"
  | "selectAll"
  | "clearSelection";

/** 一条命令：能不能执行（纯函数，可以放进 store 订阅里），以及怎么执行 */
export interface ExplorerCommand {
  isEnabled(state: FinderState, config: FinderConfig, ctx: ExplorerCommandContext): boolean;
  run(ctx: ExplorerCommandContext): unknown;
}

export type ExplorerCommandTable = Record<ExplorerCommandName, ExplorerCommand>;
