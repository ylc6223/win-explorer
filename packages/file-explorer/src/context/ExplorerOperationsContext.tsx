import {
  type ConflictResolution,
  DEFAULT_CONFIG,
  type FileItem,
  type FinderState,
  basename,
  dirname,
  finderActions,
  joinPath,
  normalizePath,
  uniqueName,
  validateWindowsName,
} from "@win-explorer/core";
import type { WinToastMessage, WinToastTone } from "@win-explorer/ui";
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { PasteConflictRequest } from "../components/dialogs/ConflictResolutionDialog";
import { useFinderStoreApi } from "./FinderStoreContext";

const TOAST_DURATION_MS = 3500;

export interface RenameCommitResult {
  ok: boolean;
  error?: string;
}

export interface ExplorerOperationsValue {
  /** 在当前目录新建文件夹，成功后自动选中并进入原地重命名 */
  createFolder: () => Promise<void>;
  /** 在当前目录新建文本文档，成功后自动选中并进入原地重命名 */
  createTextFile: () => Promise<void>;
  /** 对指定条目（或当前唯一选中条目）进入原地重命名 */
  startRename: (targetPath?: string | null) => void;
  /** 提交原地重命名（包含合法性与重名校验） */
  commitRename: (path: string, newName: string) => Promise<RenameCommitResult>;
  /** 取消原地重命名 */
  cancelRename: () => void;
  /** 请求删除条目（默认经过确认弹窗边界） */
  requestDelete: (targetPaths?: readonly string[]) => Promise<void>;
  /** 复制条目到内部剪贴板 */
  copyItems: (targetPaths?: readonly string[]) => void;
  /** 剪切条目到内部剪贴板 */
  cutItems: (targetPaths?: readonly string[]) => void;
  /** 粘贴剪贴板条目到目标目录（跨目录撞名时弹出冲突处理框） */
  pasteItems: (targetDir?: string) => Promise<void>;
  /** 复制条目完整路径到系统剪贴板 */
  copyItemPaths: (targetPaths?: readonly string[]) => Promise<void>;
  /** 当前是否有模态弹窗打开（供键盘 Hook 暂停列表快捷键） */
  hasOpenDialog: boolean;
  /** 删除确认弹窗状态（供布局层渲染） */
  deleteDialogItems: readonly FileItem[] | null;
  confirmDeleteDialog: () => void;
  cancelDeleteDialog: () => void;
  /** 粘贴冲突弹窗状态（供布局层渲染） */
  conflictRequest: PasteConflictRequest | null;
  resolveConflictDialog: (resolution: ConflictResolution) => void;
  cancelConflictDialog: () => void;
  /** 容器内轻提示列表与控制方法 */
  toasts: readonly WinToastMessage[];
  notify: (tone: WinToastTone, message: string) => void;
  dismissToast: (id: string) => void;
}

const ExplorerOperationsContext = createContext<ExplorerOperationsValue | null>(null);

function getNamesInDir(state: FinderState, dirPath: string): string[] {
  const loc = state.cache[state.currentLocationId];
  return (loc?.directories[dirPath]?.paths ?? []).map(basename);
}

function resolveTargets(state: FinderState, explicit?: readonly string[]): string[] {
  if (explicit && explicit.length > 0) return [...explicit];
  return [...state.selectedPaths];
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

/**
 * 统一管理命令栏、右键菜单、快捷键共用的文件操作闭环，
 * 并将“删除确认弹窗”“同名冲突弹窗”与“容器内轻提示”收口在独立边界内，
 * 方便后续在 M5 直接通过 Props 开放给业务层定制或接管。
 */
export function ExplorerOperationsProvider({ children }: { children: ReactNode }) {
  const storeApi = useFinderStoreApi();

  // ---- 容器内轻提示队列（挂载于 .we-root 内部，不污染宿主） ----------------
  const [toasts, setToasts] = useState<WinToastMessage[]>([]);
  const toastSeqRef = useRef(0);
  const toastTimersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (tone: WinToastTone, message: string) => {
      const id = `toast-${++toastSeqRef.current}`;
      setToasts((prev) => [...prev.slice(-2), { id, tone, message }]);
      const timer = setTimeout(() => {
        dismissToast(id);
      }, TOAST_DURATION_MS);
      toastTimersRef.current.set(id, timer);
    },
    [dismissToast]
  );

  useEffect(() => {
    return () => {
      for (const timer of toastTimersRef.current.values()) {
        clearTimeout(timer);
      }
      toastTimersRef.current.clear();
    };
  }, []);

  // ---- 删除确认弹窗边界 -----------------------------------------------------
  const [deleteDialogItems, setDeleteDialogItems] = useState<readonly FileItem[] | null>(null);
  const deleteResolverRef = useRef<((confirmed: boolean) => void) | null>(null);

  const openDeleteConfirm = useCallback((items: readonly FileItem[]): Promise<boolean> => {
    // 若已有未决弹窗，先取消旧的避免悬挂 Promise
    deleteResolverRef.current?.(false);
    setDeleteDialogItems(items);
    return new Promise<boolean>((resolve) => {
      deleteResolverRef.current = resolve;
    });
  }, []);

  const confirmDeleteDialog = useCallback(() => {
    const resolve = deleteResolverRef.current;
    deleteResolverRef.current = null;
    setDeleteDialogItems(null);
    resolve?.(true);
  }, []);

  const cancelDeleteDialog = useCallback(() => {
    const resolve = deleteResolverRef.current;
    deleteResolverRef.current = null;
    setDeleteDialogItems(null);
    resolve?.(false);
  }, []);

  // ---- 粘贴同名冲突弹窗边界 -------------------------------------------------
  const [conflictRequest, setConflictRequest] = useState<PasteConflictRequest | null>(null);
  const conflictResolverRef = useRef<((resolution: ConflictResolution | null) => void) | null>(
    null
  );

  const openConflictDialog = useCallback(
    (request: PasteConflictRequest): Promise<ConflictResolution | null> => {
      conflictResolverRef.current?.(null);
      setConflictRequest(request);
      return new Promise<ConflictResolution | null>((resolve) => {
        conflictResolverRef.current = resolve;
      });
    },
    []
  );

  const resolveConflictDialog = useCallback((resolution: ConflictResolution) => {
    const resolve = conflictResolverRef.current;
    conflictResolverRef.current = null;
    setConflictRequest(null);
    resolve?.(resolution);
  }, []);

  const cancelConflictDialog = useCallback(() => {
    const resolve = conflictResolverRef.current;
    conflictResolverRef.current = null;
    setConflictRequest(null);
    resolve?.(null);
  }, []);

  // ---- 核心文件操作 ---------------------------------------------------------
  const createFolder = useCallback(async () => {
    const state = storeApi.getState();
    if (!finderActions.newFolder.isEnabled(state, DEFAULT_CONFIG, {})) return;
    try {
      const names = getNamesInDir(state, state.currentPath);
      const nextName = uniqueName("新建文件夹", names);
      const item = await state.createDirectory({ name: nextName });
      const latest = storeApi.getState();
      latest.setSelection([item.path]);
      latest.startEditing(item.path);
    } catch (error) {
      notify("error", `新建文件夹失败：${getErrorMessage(error, "请稍后重试")}`);
    }
  }, [notify, storeApi]);

  const createTextFile = useCallback(async () => {
    const state = storeApi.getState();
    if (!finderActions.newFile.isEnabled(state, DEFAULT_CONFIG, {})) return;
    try {
      const names = getNamesInDir(state, state.currentPath);
      const nextName = uniqueName("新建 文本文档.txt", names);
      const item = await state.createFile({ name: nextName, content: "" });
      const latest = storeApi.getState();
      latest.setSelection([item.path]);
      latest.startEditing(item.path);
    } catch (error) {
      notify("error", `新建文本文档失败：${getErrorMessage(error, "请稍后重试")}`);
    }
  }, [notify, storeApi]);

  const startRename = useCallback(
    (targetPath?: string | null) => {
      const state = storeApi.getState();
      const ctx = targetPath ? { targetPath } : {};
      if (!finderActions.rename.isEnabled(state, DEFAULT_CONFIG, ctx)) return;
      const target = targetPath ?? [...state.selectedPaths][0];
      if (target) {
        state.startEditing(target);
      }
    },
    [storeApi]
  );

  const cancelRename = useCallback(() => {
    storeApi.getState().stopEditing();
  }, [storeApi]);

  const commitRename = useCallback(
    async (path: string, rawName: string): Promise<RenameCommitResult> => {
      const nextName = rawName.trim();
      const currentName = basename(path);
      if (nextName === currentName) {
        storeApi.getState().stopEditing();
        return { ok: true };
      }

      const invalid = validateWindowsName(rawName);
      if (invalid) {
        return { ok: false, error: invalid };
      }

      const state = storeApi.getState();
      const parentDir = dirname(path);
      const siblingNames = getNamesInDir(state, parentDir);
      if (siblingNames.includes(nextName)) {
        return { ok: false, error: `此位置已包含名为“${nextName}”的项目` };
      }

      try {
        const renamed = await state.rename(path, nextName);
        storeApi.getState().stopEditing();
        storeApi.getState().setSelection([renamed.path]);
        return { ok: true };
      } catch (error) {
        const message = getErrorMessage(error, "重命名失败");
        return { ok: false, error: message };
      }
    },
    [storeApi]
  );

  const requestDelete = useCallback(
    async (targetPaths?: readonly string[]) => {
      const state = storeApi.getState();
      const targets = resolveTargets(state, targetPaths);
      if (targets.length === 0) return;

      const ctx = targets.length === 1 ? { targetPath: targets[0] } : {};
      if (
        !state.capabilities.delete ||
        !finderActions.delete.isEnabled(
          { ...state, selectedPaths: new Set(targets) },
          DEFAULT_CONFIG,
          ctx
        )
      ) {
        return;
      }

      const entries = state.cache[state.currentLocationId]?.entries ?? {};
      const items: FileItem[] = targets.map(
        (p) =>
          entries[p] ?? {
            path: p,
            name: basename(p),
            kind: "file",
          }
      );

      const confirmed = await openDeleteConfirm(items);
      if (!confirmed) return;

      try {
        const result = await storeApi.getState().deleteItems(targets);
        if (result.failed.length === 0) {
          notify(
            "success",
            result.ok.length === 1
              ? `已删除“${items[0]?.name ?? ""}”`
              : `已删除 ${result.ok.length} 个项目`
          );
        } else if (result.ok.length > 0) {
          notify(
            "warning",
            `已删除 ${result.ok.length} 个项目，${result.failed.length} 个失败：${result.failed[0]?.error.message ?? ""}`
          );
        } else {
          notify("error", `删除失败：${result.failed[0]?.error.message ?? "请稍后重试"}`);
        }
      } catch (error) {
        notify("error", `删除失败：${getErrorMessage(error, "请稍后重试")}`);
      }
    },
    [notify, openDeleteConfirm, storeApi]
  );

  const copyItems = useCallback(
    (targetPaths?: readonly string[]) => {
      const state = storeApi.getState();
      const targets = resolveTargets(state, targetPaths);
      if (targets.length === 0) return;
      state.copyToClipboard(targets);
    },
    [storeApi]
  );

  const cutItems = useCallback(
    (targetPaths?: readonly string[]) => {
      const state = storeApi.getState();
      const targets = resolveTargets(state, targetPaths);
      if (targets.length === 0) return;
      if (
        !finderActions.cut.isEnabled(
          { ...state, selectedPaths: new Set(targets) },
          DEFAULT_CONFIG,
          {}
        )
      ) {
        return;
      }
      state.cutToClipboard(targets);
    },
    [storeApi]
  );

  const pasteItems = useCallback(
    async (targetDir?: string) => {
      const state = storeApi.getState();
      const dest = normalizePath(targetDir ?? state.currentPath);
      const ctx = targetDir ? { targetPath: dest } : {};
      if (!finderActions.paste.isEnabled(state, DEFAULT_CONFIG, ctx)) return;
      const clipboard = state.clipboard;
      if (!clipboard || clipboard.paths.length === 0) return;

      // 确保目标目录内容已加载，以便准确检测同名冲突
      const existingDir = state.cache[state.currentLocationId]?.directories[dest];
      if (!existingDir || existingDir.status === "idle") {
        await state.loadDirectory(dest);
      }

      const latest = storeApi.getState();
      const existingNames = new Set(getNamesInDir(latest, dest));
      const conflictNames: string[] = [];
      for (const sourcePath of clipboard.paths) {
        // 同目录复制总是生成副本，同目录剪切忽略，均不弹冲突框
        if (dirname(sourcePath) === dest) continue;
        const name = basename(sourcePath);
        if (existingNames.has(name)) {
          conflictNames.push(name);
        }
      }

      let resolution: ConflictResolution | undefined;
      if (conflictNames.length > 0) {
        const chosen = await openConflictDialog({
          conflictNames,
          mode: clipboard.mode,
        });
        if (!chosen) return;
        resolution = chosen;
      }

      try {
        const result = await storeApi
          .getState()
          .paste(dest, resolution ? { conflictResolution: resolution } : undefined);
        if (result.failed.length > 0) {
          notify("error", `粘贴失败：${result.failed[0]?.error.message ?? "请稍后重试"}`);
        }
      } catch (error) {
        notify("error", `粘贴失败：${getErrorMessage(error, "请稍后重试")}`);
      }
    },
    [notify, openConflictDialog, storeApi]
  );

  const copyItemPaths = useCallback(
    async (targetPaths?: readonly string[]) => {
      const state = storeApi.getState();
      const targets = resolveTargets(state, targetPaths);
      if (targets.length === 0) return;
      const text = targets.map((p) => joinPath(p)).join("\n");
      try {
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
        }
        notify(
          "info",
          targets.length === 1 ? "已复制文件地址" : `已复制 ${targets.length} 个文件地址`
        );
      } catch {
        notify("error", "无法写入系统剪贴板");
      }
    },
    [notify, storeApi]
  );

  const hasOpenDialog = Boolean(deleteDialogItems?.length) || Boolean(conflictRequest);

  const value = useMemo<ExplorerOperationsValue>(
    () => ({
      createFolder,
      createTextFile,
      startRename,
      commitRename,
      cancelRename,
      requestDelete,
      copyItems,
      cutItems,
      pasteItems,
      copyItemPaths,
      hasOpenDialog,
      deleteDialogItems,
      confirmDeleteDialog,
      cancelDeleteDialog,
      conflictRequest,
      resolveConflictDialog,
      cancelConflictDialog,
      toasts,
      notify,
      dismissToast,
    }),
    [
      createFolder,
      createTextFile,
      startRename,
      commitRename,
      cancelRename,
      requestDelete,
      copyItems,
      cutItems,
      pasteItems,
      copyItemPaths,
      hasOpenDialog,
      deleteDialogItems,
      confirmDeleteDialog,
      cancelDeleteDialog,
      conflictRequest,
      resolveConflictDialog,
      cancelConflictDialog,
      toasts,
      notify,
      dismissToast,
    ]
  );

  return (
    <ExplorerOperationsContext.Provider value={value}>
      {children}
    </ExplorerOperationsContext.Provider>
  );
}

export function useExplorerOperations(): ExplorerOperationsValue {
  const ctx = useContext(ExplorerOperationsContext);
  if (!ctx) {
    throw new Error("useExplorerOperations 必须在 <ExplorerOperationsProvider> 内部使用");
  }
  return ctx;
}
