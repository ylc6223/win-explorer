import {
  type ActionContext,
  type ConflictResolution,
  type FileItem,
  type FinderActionName,
  type FinderConfig,
  FinderError,
  type FinderState,
  type FinderStoreApi,
  actionTargets,
  basename,
  finderActions,
  normalizePath,
  previewTransferConflicts,
  selectItem,
} from "@win-explorer/core";
import { type MutableRefObject, useMemo } from "react";
import type { ExplorerNotify } from "../context/ExplorerToastContext";
import type { ReportError } from "../errors/ExplorerErrorContext";
import type { LubanExplorerAdapter } from "../types";
import { createTagCommands } from "./tagCommands";
import type {
  ExplorerCommand,
  ExplorerCommandTable,
  PasteConflictRequest,
  TransferTargetRequest,
} from "./types";

export interface CommandTableDeps {
  setTagManager: (mode: "list" | "new") => void;
  setActiveTagId: (update: (id: string | null) => string | null) => void;
  notifyMutation: () => void;
  storeApi: FinderStoreApi;
  configRef: MutableRefObject<FinderConfig>;
  adapterRef: MutableRefObject<LubanExplorerAdapter | undefined>;
  displayedItemsRef: MutableRefObject<readonly FileItem[]>;
  isTagModeRef: MutableRefObject<boolean>;
  clearActiveTag: () => void;
  refreshActiveTag: () => void;
  notify: ExplorerNotify;
  reportError: ReportError;
  confirmDelete: (items: readonly FileItem[]) => Promise<boolean>;
  resolveConflicts: (request: PasteConflictRequest) => Promise<ConflictResolution | null>;
  selectTransferTarget: (request: TransferTargetRequest) => Promise<string | null>;
  openPropertiesDialog?: (item: FileItem) => void;
}

interface CommandRuntime extends Omit<CommandTableDeps, "configRef"> {
  getConfig: () => FinderConfig;
}

/** 粘贴目标：右键的是文件夹就粘贴进去，否则粘贴到当前目录（和 core 的 paste 动作一致） */
function pasteDestination(state: FinderState, ctx: ActionContext): string {
  const target = ctx.targetPath ? selectItem(state, ctx.targetPath) : undefined;
  return target?.kind === "directory" ? target.path : state.currentPath;
}

/** 统一包装基于 core 标准动作的命令：复用 core 的 isEnabled，执行前自动守卫 */
function guardCoreAction(
  runtime: CommandRuntime,
  name: FinderActionName,
  run: (ctx: ActionContext) => unknown
): ExplorerCommand {
  const action = finderActions[name];
  return {
    isEnabled: action.isEnabled,
    run: (ctx) => {
      if (!action.isEnabled(runtime.storeApi.getState(), runtime.getConfig(), ctx)) return;
      return run(ctx);
    },
  };
}

/** 导航类命令（后退/前进/上一级）：执行前统一退出标签筛选态，再复用 core 标准动作 */
function createNavigationCommand(
  runtime: CommandRuntime,
  name: "back" | "forward" | "up"
): ExplorerCommand {
  const { clearActiveTag } = runtime;
  const action = finderActions[name];
  return guardCoreAction(runtime, name, (ctx) => {
    clearActiveTag();
    return action.run(runtime.storeApi, runtime.getConfig(), ctx);
  });
}

/** 刷新命令：标签筛选模式下刷新当前标签结果，否则刷新当前目录 */
function createRefreshCommand(runtime: CommandRuntime): ExplorerCommand {
  const { storeApi, isTagModeRef, refreshActiveTag } = runtime;
  const action = finderActions.refresh;
  return {
    isEnabled: (state, config, ctx) => {
      if (isTagModeRef.current) return true;
      return action.isEnabled(state, config, ctx);
    },
    run: (ctx) => {
      if (isTagModeRef.current) {
        refreshActiveTag();
        return;
      }
      if (!action.isEnabled(storeApi.getState(), runtime.getConfig(), ctx)) return;
      return action.run(storeApi, runtime.getConfig(), ctx);
    },
  };
}

/** 直接透传 core 标准动作 */
function passthroughAction(runtime: CommandRuntime, name: FinderActionName): ExplorerCommand {
  const action = finderActions[name];
  return guardCoreAction(runtime, name, (ctx) =>
    action.run(runtime.storeApi, runtime.getConfig(), ctx)
  );
}

/** 新建成功后 core 会选中新条目并进入改名；失败时报告错误（同错误实例会自动去重） */
function createCreateAndRenameCommand(
  runtime: CommandRuntime,
  name: "newFile" | "newFolder"
): ExplorerCommand {
  const { storeApi, reportError } = runtime;
  const action = finderActions[name];
  return guardCoreAction(runtime, name, async (ctx) => {
    try {
      await action.run(storeApi, runtime.getConfig(), ctx);
    } catch (error) {
      const latestState = storeApi.getState();
      reportError(error, {
        operation: name === "newFile" ? "createFile" : "createDirectory",
        locationId: latestState.currentLocationId,
        paths: [latestState.currentPath],
      });
    }
  });
}

function notifyDeleteResult(
  notify: ExplorerNotify,
  items: readonly FileItem[],
  okCount: number,
  failedCount: number
): void {
  if (okCount === 0) return;
  if (failedCount > 0) {
    notify("warning", `已删除 ${okCount} 个项目，${failedCount} 个未能删除`);
    return;
  }
  notify("success", okCount === 1 ? `已删除“${items[0]?.name ?? ""}”` : `已删除 ${okCount} 个项目`);
}

function findDisplayedItem(
  displayedItems: readonly FileItem[],
  path: string
): FileItem | undefined {
  return displayedItems.find((item) => item.path === path);
}

/** 删除前先弹确认框；失败条目已由 store 的 onError 报告，这里只提示成功结果 */
function createDeleteCommand(runtime: CommandRuntime): ExplorerCommand {
  const { storeApi, displayedItemsRef, confirmDelete, notify } = runtime;
  return guardCoreAction(runtime, "delete", async (ctx) => {
    const initialState = storeApi.getState();
    const targets = actionTargets(initialState, ctx);
    const items = targets.map(
      (path): FileItem =>
        findDisplayedItem(displayedItemsRef.current, path) ??
        selectItem(initialState, path) ?? { path, name: basename(path), kind: "file" }
    );
    if (!(await confirmDelete(items))) return;

    const result = await storeApi.getState().deleteItems(targets);
    notifyDeleteResult(notify, items, result.ok.length, result.failed.length);
  });
}

/** 全选：标签筛选模式下仅选中屏幕上显示的条目；其他模式沿用 core 的全选逻辑 */
function createSelectAllCommand(runtime: CommandRuntime): ExplorerCommand {
  const { storeApi, displayedItemsRef, isTagModeRef } = runtime;
  const coreSelectAll = finderActions.selectAll;
  return {
    isEnabled: (state, config, ctx) => {
      if (isTagModeRef.current) {
        return displayedItemsRef.current.length > 0;
      }
      return coreSelectAll.isEnabled(state, config, ctx);
    },
    run: (ctx) => {
      if (isTagModeRef.current) {
        const paths = displayedItemsRef.current.map((item) => item.path);
        if (paths.length === 0) return;
        const first = paths[0] ?? null;
        storeApi.getState().setSelection(new Set(paths), {
          anchorPath: first,
          focusedPath: first,
        });
        return;
      }
      if (!coreSelectAll.isEnabled(storeApi.getState(), runtime.getConfig(), ctx)) return;
      return coreSelectAll.run(storeApi, runtime.getConfig(), ctx);
    },
  };
}

/** 粘贴前按需加载目标目录并处理同名冲突，异步等待后重新核对最新剪贴板状态 */
function createPasteCommand(runtime: CommandRuntime): ExplorerCommand {
  const { storeApi, resolveConflicts, reportError } = runtime;
  return guardCoreAction(runtime, "paste", async (ctx) => {
    const initialState = storeApi.getState();
    if (!initialState.clipboard) return;
    const dest = normalizePath(pasteDestination(initialState, ctx));

    // 目标目录没加载过时先加载，否则同名检测看不到里面的文件
    const dir = initialState.cache[initialState.currentLocationId]?.directories[dest];
    if (!dir || dir.status === "idle") {
      await initialState.loadDirectory(dest);
    }

    const afterLoadState = storeApi.getState();
    if (!afterLoadState.clipboard) return;

    const conflicts = previewTransferConflicts(
      afterLoadState,
      afterLoadState.clipboard.paths,
      dest
    );
    let resolution: ConflictResolution | undefined;
    if (conflicts.length > 0) {
      const chosen = await resolveConflicts({
        conflictNames: conflicts.map(basename),
        mode: afterLoadState.clipboard.mode,
      });
      if (!chosen) return;
      resolution = chosen;
    }

    const latestState = storeApi.getState();
    if (!latestState.clipboard) return;
    const activePaths = latestState.clipboard.paths;

    // 部分条目失败时 store 的 onError 已经报告，这里只处理整体抛出的错误（如跨位置粘贴）
    try {
      await latestState.paste(dest, resolution ? { conflictResolution: resolution } : undefined);
    } catch (error) {
      reportError(error, {
        operation: "paste",
        locationId: storeApi.getState().currentLocationId,
        paths: activePaths,
      });
    }
  });
}

/** 把选中条目的规范化路径写入系统剪贴板 */
function createCopyPathCommand(runtime: CommandRuntime): ExplorerCommand {
  const { storeApi, notify, reportError } = runtime;
  return {
    isEnabled: (state, _config, ctx) => actionTargets(state, ctx).length > 0,
    run: async (ctx) => {
      const state = storeApi.getState();
      const targets = actionTargets(state, ctx);
      if (targets.length === 0) return;
      const errorContext = {
        operation: "copyPath" as const,
        locationId: state.currentLocationId,
        paths: targets,
      };
      const clipboard = typeof navigator === "undefined" ? undefined : navigator.clipboard;
      if (!clipboard?.writeText) {
        reportError(new FinderError("unsupported", "Clipboard API is unavailable"), errorContext);
        return;
      }
      try {
        await clipboard.writeText(targets.map((p) => normalizePath(p)).join("\n"));
        notify(
          "info",
          targets.length === 1 ? "已复制文件地址" : `已复制 ${targets.length} 个文件地址`
        );
      } catch (error) {
        reportError(error, errorContext);
      }
    },
  };
}

function notifyTransferResult(
  notify: ExplorerNotify,
  mode: "copy" | "move",
  okCount: number,
  failedCount: number
): void {
  if (okCount === 0) return;
  const verb = mode === "move" ? "移动" : "复制";
  if (failedCount > 0) {
    notify("warning", `已${verb} ${okCount} 个项目，${failedCount} 个未能${verb}`);
    return;
  }
  notify("success", `已${verb} ${okCount} 个项目`);
}

/** 弹窗选择目标目录后执行复制或移动，按需加载目标目录并处理同名冲突 */
function createTransferToCommand(runtime: CommandRuntime, mode: "copy" | "move"): ExplorerCommand {
  const { storeApi, selectTransferTarget, resolveConflicts, notify, reportError } = runtime;
  return {
    isEnabled: (state, _config, ctx) => {
      if (actionTargets(state, ctx).length === 0) return false;
      return mode === "move" ? state.capabilities.move : state.capabilities.copy;
    },
    run: async (ctx) => {
      const initialState = storeApi.getState();
      const canRun =
        mode === "move" ? initialState.capabilities.move : initialState.capabilities.copy;
      const targets = actionTargets(initialState, ctx);
      if (!canRun || targets.length === 0) return;

      const selectedDest = await selectTransferTarget({ mode, sourcePaths: targets });
      if (!selectedDest) return;

      const dest = normalizePath(selectedDest);
      const beforeLoadState = storeApi.getState();
      const dir = beforeLoadState.cache[beforeLoadState.currentLocationId]?.directories[dest];
      if (!dir || dir.status === "idle") {
        await beforeLoadState.loadDirectory(dest);
      }

      const afterLoadState = storeApi.getState();
      const conflicts = previewTransferConflicts(afterLoadState, targets, dest);
      let resolution: ConflictResolution | undefined;
      if (conflicts.length > 0) {
        const chosen = await resolveConflicts({
          conflictNames: conflicts.map(basename),
          mode: mode === "move" ? "cut" : "copy",
        });
        if (!chosen) return;
        resolution = chosen;
      }

      const latestState = storeApi.getState();
      try {
        const opts = resolution ? { conflictResolution: resolution } : undefined;
        const result =
          mode === "move"
            ? await latestState.move(targets, dest, opts)
            : await latestState.copy(targets, dest, opts);
        notifyTransferResult(notify, mode, result.ok.length, result.failed.length);
      } catch (error) {
        reportError(error, {
          operation: mode,
          locationId: storeApi.getState().currentLocationId,
          paths: targets,
        });
      }
    },
  };
}

/** 通过 `adapter.openWith` 用指定应用打开单个普通文件 */
function createOpenWithCommand(runtime: CommandRuntime): ExplorerCommand {
  const { storeApi, adapterRef, displayedItemsRef, reportError } = runtime;
  return {
    isEnabled: (state, _config, ctx) => {
      if (!adapterRef.current?.openWith) return false;
      const targets = actionTargets(state, ctx);
      if (targets.length !== 1) return false;
      const path = targets[0];
      if (!path) return false;
      const item = findDisplayedItem(displayedItemsRef.current, path) ?? selectItem(state, path);
      return item?.kind === "file";
    },
    run: async (ctx) => {
      const openWithApi = adapterRef.current?.openWith;
      if (!openWithApi || !ctx.optionId) return;
      const state = storeApi.getState();
      const targets = actionTargets(state, ctx);
      if (targets.length !== 1) return;
      const path = targets[0];
      if (!path) return;
      const item = findDisplayedItem(displayedItemsRef.current, path) ?? selectItem(state, path);
      if (!item || item.kind !== "file") return;

      try {
        await openWithApi.open(item, ctx.optionId);
      } catch (error) {
        reportError(error, {
          operation: "openWith",
          locationId: storeApi.getState().currentLocationId,
          paths: [item.path],
        });
      }
    },
  };
}

/** 打开单个选中条目的属性弹窗（第四批接入弹窗本体） */
function createOpenPropertiesCommand(runtime: CommandRuntime): ExplorerCommand {
  const { storeApi, displayedItemsRef, openPropertiesDialog } = runtime;
  return {
    isEnabled: (state, _config, ctx) => actionTargets(state, ctx).length === 1,
    run: (ctx) => {
      const state = storeApi.getState();
      const targets = actionTargets(state, ctx);
      if (targets.length !== 1) return;
      const path = targets[0];
      if (!path) return;
      const item = findDisplayedItem(displayedItemsRef.current, path) ?? selectItem(state, path);
      if (!item) return;
      openPropertiesDialog?.(item);
    },
  };
}

/**
 * 组装 LUBAN 实例的命令表。大多数命令直接复用 core 的 `finderActions`；
 * 删除（先确认）、粘贴（先处理同名）、复制/移动到（先选目标目录）、打开方式、复制地址由独立构建函数编排。
 * 判断能不能执行一律用 core 的 `isEnabled`，保证各入口看到的可用状态一致。
 */
export function useCommandTable({
  storeApi,
  configRef,
  adapterRef,
  displayedItemsRef,
  isTagModeRef,
  clearActiveTag,
  refreshActiveTag,
  notify,
  reportError,
  confirmDelete,
  resolveConflicts,
  selectTransferTarget,
  setTagManager,
  setActiveTagId,
  notifyMutation,
  openPropertiesDialog,
}: CommandTableDeps): ExplorerCommandTable {
  return useMemo<ExplorerCommandTable>(() => {
    const runtime: CommandRuntime = {
      storeApi,
      getConfig: () => configRef.current,
      adapterRef,
      displayedItemsRef,
      isTagModeRef,
      clearActiveTag,
      refreshActiveTag,
      notify,
      reportError,
      confirmDelete,
      resolveConflicts,
      selectTransferTarget,
      setTagManager,
      setActiveTagId,
      notifyMutation,
      openPropertiesDialog,
    };

    return {
      ...createTagCommands(runtime),
      back: createNavigationCommand(runtime, "back"),
      forward: createNavigationCommand(runtime, "forward"),
      up: createNavigationCommand(runtime, "up"),
      refresh: createRefreshCommand(runtime),
      open: passthroughAction(runtime, "open"),
      openWith: createOpenWithCommand(runtime),
      openProperties: createOpenPropertiesCommand(runtime),
      newFile: createCreateAndRenameCommand(runtime, "newFile"),
      newFolder: createCreateAndRenameCommand(runtime, "newFolder"),
      rename: passthroughAction(runtime, "rename"),
      copy: passthroughAction(runtime, "copy"),
      cut: passthroughAction(runtime, "cut"),
      selectAll: createSelectAllCommand(runtime),
      clearSelection: passthroughAction(runtime, "clearSelection"),
      delete: createDeleteCommand(runtime),
      paste: createPasteCommand(runtime),
      copyTo: createTransferToCommand(runtime, "copy"),
      moveTo: createTransferToCommand(runtime, "move"),
      copyPath: createCopyPathCommand(runtime),
    };
  }, [
    clearActiveTag,
    configRef,
    confirmDelete,
    displayedItemsRef,
    isTagModeRef,
    adapterRef,
    notify,
    setTagManager,
    setActiveTagId,
    notifyMutation,
    openPropertiesDialog,
    refreshActiveTag,
    reportError,
    resolveConflicts,
    selectTransferTarget,
    storeApi,
  ]);
}
