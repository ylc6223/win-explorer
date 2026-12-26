import {
  type ActionContext,
  type ConflictResolution,
  type FileItem,
  type FinderConfig,
  FinderError,
  type FinderStoreApi,
  actionTargets,
  basename,
  finderActions,
  joinPath,
  normalizePath,
  previewTransferConflicts,
  selectItem,
} from "@win-explorer/core";
import { type MutableRefObject, useMemo } from "react";
import type { ExplorerNotify } from "../context/ExplorerToastContext";
import type { ReportError } from "../errors/ExplorerErrorContext";
import type { ExplorerCommandTable, PasteConflictRequest } from "./types";

export interface CommandTableDeps {
  storeApi: FinderStoreApi;
  configRef: MutableRefObject<FinderConfig>;
  notify: ExplorerNotify;
  reportError: ReportError;
  openFile: (item: FileItem) => void;
  confirmDelete: (items: readonly FileItem[]) => Promise<boolean>;
  resolveConflicts: (request: PasteConflictRequest) => Promise<ConflictResolution | null>;
}

/** 粘贴目标：右键的是文件夹就粘贴进去，否则粘贴到当前目录（和 core 的 paste 动作一致） */
function pasteDestination(storeApi: FinderStoreApi, ctx: ActionContext): string {
  const state = storeApi.getState();
  const target = ctx.targetPath ? selectItem(state, ctx.targetPath) : undefined;
  return target?.kind === "directory" ? target.path : state.currentPath;
}

/**
 * 组装 LUBAN 实例的命令表。大多数命令直接复用 core 的 `finderActions`；
 * 删除（先确认）、粘贴（先处理同名）、复制地址（写系统剪贴板）改写 `run`。
 * 判断能不能执行一律用 core 的 `isEnabled`，保证各入口看到的可用状态一致。
 */
export function useCommandTable({
  storeApi,
  configRef,
  notify,
  reportError,
  openFile,
  confirmDelete,
  resolveConflicts,
}: CommandTableDeps): ExplorerCommandTable {
  return useMemo<ExplorerCommandTable>(() => {
    const config = () => configRef.current;
    const enabled = (name: keyof typeof finderActions, ctx: ActionContext) =>
      finderActions[name].isEnabled(storeApi.getState(), config(), ctx);
    const passthrough = (name: keyof typeof finderActions) => ({
      isEnabled: finderActions[name].isEnabled,
      run: (ctx: ActionContext) => {
        if (!enabled(name, ctx)) return;
        return finderActions[name].run(storeApi, config(), ctx);
      },
    });

    /** 新建成功后 core 会选中新条目并进入改名；失败时报告错误 */
    const createThenRename = (name: "newFile" | "newFolder") => ({
      isEnabled: finderActions[name].isEnabled,
      run: async (ctx: ActionContext) => {
        if (!enabled(name, ctx)) return;
        try {
          await finderActions[name].run(storeApi, config(), ctx);
        } catch (error) {
          const state = storeApi.getState();
          reportError(error, {
            operation: name === "newFile" ? "createFile" : "createDirectory",
            locationId: state.currentLocationId,
            paths: [state.currentPath],
          });
        }
      },
    });

    return {
      back: passthrough("back"),
      forward: passthrough("forward"),
      up: passthrough("up"),
      refresh: passthrough("refresh"),
      open: {
        isEnabled: finderActions.open.isEnabled,
        run: (ctx) => {
          if (!enabled("open", ctx)) return;
          const state = storeApi.getState();
          const targets = actionTargets(state, ctx);
          const firstPath = targets[0];
          if (!firstPath) return;
          const item = selectItem(state, firstPath);
          if (!item) return;
          if (item.kind === "directory") {
            return state.navigate(item.path);
          }
          openFile(item);
        },
      },
      newFile: createThenRename("newFile"),
      newFolder: createThenRename("newFolder"),
      rename: passthrough("rename"),
      copy: passthrough("copy"),
      cut: passthrough("cut"),
      selectAll: passthrough("selectAll"),
      clearSelection: passthrough("clearSelection"),

      delete: {
        isEnabled: finderActions.delete.isEnabled,
        run: async (ctx) => {
          if (!enabled("delete", ctx)) return;
          const state = storeApi.getState();
          const targets = actionTargets(state, ctx);
          const items = targets.map(
            (path): FileItem =>
              selectItem(state, path) ?? { path, name: basename(path), kind: "file" }
          );
          if (!(await confirmDelete(items))) return;

          const result = await storeApi.getState().deleteItems(targets);
          if (result.ok.length === 0) return;
          if (result.failed.length > 0) {
            notify(
              "warning",
              `已删除 ${result.ok.length} 个项目，${result.failed.length} 个未能删除`
            );
          } else {
            notify(
              "success",
              result.ok.length === 1
                ? `已删除“${items[0]?.name ?? ""}”`
                : `已删除 ${result.ok.length} 个项目`
            );
          }
        },
      },

      paste: {
        isEnabled: finderActions.paste.isEnabled,
        run: async (ctx) => {
          if (!enabled("paste", ctx)) return;
          const state = storeApi.getState();
          const clipboard = state.clipboard;
          if (!clipboard) return;
          const dest = normalizePath(pasteDestination(storeApi, ctx));

          const dir = state.cache[state.currentLocationId]?.directories[dest];
          if (!dir || dir.status === "idle") await state.loadDirectory(dest);

          const conflicts = previewTransferConflicts(storeApi.getState(), clipboard.paths, dest);
          let resolution: ConflictResolution | undefined;
          if (conflicts.length > 0) {
            const chosen = await resolveConflicts({
              conflictNames: conflicts.map(basename),
              mode: clipboard.mode,
            });
            if (!chosen) return;
            resolution = chosen;
          }

          try {
            await storeApi
              .getState()
              .paste(dest, resolution ? { conflictResolution: resolution } : undefined);
          } catch (error) {
            reportError(error, {
              operation: "paste",
              locationId: storeApi.getState().currentLocationId,
              paths: clipboard.paths,
            });
          }
        },
      },

      copyPath: {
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
            reportError(
              new FinderError("unsupported", "Clipboard API is unavailable"),
              errorContext
            );
            return;
          }
          try {
            await clipboard.writeText(targets.map((p) => joinPath(p)).join("\n"));
            notify(
              "info",
              targets.length === 1 ? "已复制文件地址" : `已复制 ${targets.length} 个文件地址`
            );
          } catch (error) {
            reportError(error, errorContext);
          }
        },
      },
    };
  }, [configRef, confirmDelete, notify, openFile, reportError, resolveConflicts, storeApi]);
}
