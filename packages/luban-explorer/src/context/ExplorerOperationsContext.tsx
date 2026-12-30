import {
  type ActionContext,
  type ConflictResolution,
  DEFAULT_CONFIG,
  type FileItem,
  type FinderConfig,
  basename,
  normalizeName,
} from "@win-explorer/core";
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  ExplorerCommandName,
  ExplorerCommandTable,
  PasteConflictRequest,
} from "../commands/types";
import { useCommandTable } from "../commands/useCommandTable";
import { useReportError } from "../errors/ExplorerErrorContext";
import { asFinderError, describeErrorReason } from "../errors/messages";
import { useDisplayedItems } from "../hooks/useDisplayedItems";
import { useFinderOpenFile } from "./ExplorerEventsContext";
import { useLubanTags } from "./ExplorerTagsContext";
import { useExplorerNotify } from "./ExplorerToastContext";
import { useFinderStore, useFinderStoreApi } from "./FinderStoreContext";

export interface RenameCommitResult {
  ok: boolean;
  error?: string;
}

/** 命令表和改名流程，引用在实例生命周期内固定，弹窗开关不会让使用方重新渲染 */
export interface ExplorerCommandsValue {
  commands: ExplorerCommandTable;
  config: FinderConfig;
  commitRename: (path: string, newName: string) => Promise<RenameCommitResult>;
  cancelRename: () => void;
  /** 读取当前屏幕上显示的条目列表（供事件回调按需读取，避免调用方在渲染期订阅筛选状态） */
  getDisplayedItems: () => readonly FileItem[];
  /** 标签模式下覆盖 selectAll 命令的启用状态，非标签模式为 null */
  tagSelectAllEnabled: boolean | null;
}

/** 删除确认和同名冲突两个弹窗的状态（弹窗 UI 在第四批接入） */
export interface ExplorerDialogsValue {
  hasOpenDialog: boolean;
  deleteDialogItems: readonly FileItem[] | null;
  confirmDeleteDialog: () => void;
  cancelDeleteDialog: () => void;
  conflictRequest: PasteConflictRequest | null;
  resolveConflictDialog: (resolution: ConflictResolution) => void;
  cancelConflictDialog: () => void;
}

const ExplorerCommandsContext = createContext<ExplorerCommandsValue | null>(null);
const ExplorerDialogsContext = createContext<ExplorerDialogsValue | null>(null);

/** 用一个“等用户回答”的 Promise 驱动弹窗 */
function usePendingAnswer<TRequest, TAnswer>(cancelled: TAnswer) {
  const [request, setRequest] = useState<TRequest | null>(null);
  const resolverRef = useRef<((answer: TAnswer) => void) | null>(null);

  const ask = useCallback(
    (next: TRequest): Promise<TAnswer> => {
      resolverRef.current?.(cancelled);
      setRequest(next);
      return new Promise<TAnswer>((resolve) => {
        resolverRef.current = resolve;
      });
    },
    [cancelled]
  );

  const answer = useCallback((value: TAnswer) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setRequest(null);
    resolve?.(value);
  }, []);

  return { request, ask, answer };
}

export interface ExplorerOperationsProviderProps {
  config?: FinderConfig;
  children: ReactNode;
}

/**
 * 当前实例的命令表与弹窗边界。
 * 命令栏、右键菜单、快捷键都从这里取命令并统一执行。
 */
export function ExplorerOperationsProvider({
  config = DEFAULT_CONFIG,
  children,
}: ExplorerOperationsProviderProps) {
  const storeApi = useFinderStoreApi();
  const notify = useExplorerNotify();
  const reportError = useReportError();
  const openFile = useFinderOpenFile();
  const { setActiveTagId, refreshActiveTag } = useLubanTags();
  const clearActiveTag = useCallback(() => {
    setActiveTagId(null);
  }, [setActiveTagId]);
  const { items: displayedItems, isTagMode } = useDisplayedItems();
  const displayedItemsRef = useRef<readonly FileItem[]>(displayedItems);
  displayedItemsRef.current = displayedItems;
  const getDisplayedItems = useCallback(() => displayedItemsRef.current, []);
  const isTagModeRef = useRef(isTagMode);
  isTagModeRef.current = isTagMode;
  const tagSelectAllEnabled = isTagMode ? displayedItems.length > 0 : null;

  const mergedConfig = useMemo<FinderConfig>(
    () => ({ ...config, onOpen: config.onOpen ?? openFile }),
    [config, openFile]
  );
  const configRef = useRef(mergedConfig);
  configRef.current = mergedConfig;

  const deleteDialog = usePendingAnswer<readonly FileItem[], boolean>(false);
  const conflictDialog = usePendingAnswer<PasteConflictRequest, ConflictResolution | null>(null);

  const commands = useCommandTable({
    storeApi,
    configRef,
    displayedItemsRef,
    isTagModeRef,
    clearActiveTag,
    refreshActiveTag,
    notify,
    reportError,
    confirmDelete: deleteDialog.ask,
    resolveConflicts: conflictDialog.ask,
  });

  const commitRename = useCallback(
    async (path: string, rawName: string): Promise<RenameCommitResult> => {
      if (normalizeName(rawName, { rules: "windows" }) === basename(path)) {
        storeApi.getState().stopEditing();
        return { ok: true };
      }
      try {
        const renamed = await storeApi.getState().rename(path, rawName);
        storeApi.getState().stopEditing();
        storeApi.getState().selectSingle(renamed.path);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: describeErrorReason(asFinderError(error), "rename") };
      }
    },
    [storeApi]
  );

  const cancelRename = useCallback(() => {
    storeApi.getState().stopEditing();
  }, [storeApi]);

  const commandsValue = useMemo<ExplorerCommandsValue>(
    () => ({
      commands,
      config: mergedConfig,
      commitRename,
      cancelRename,
      getDisplayedItems,
      tagSelectAllEnabled,
    }),
    [commands, mergedConfig, commitRename, cancelRename, getDisplayedItems, tagSelectAllEnabled]
  );

  const { answer: answerDelete } = deleteDialog;
  const { answer: answerConflict } = conflictDialog;
  const dialogsValue = useMemo<ExplorerDialogsValue>(
    () => ({
      hasOpenDialog: Boolean(deleteDialog.request?.length) || Boolean(conflictDialog.request),
      deleteDialogItems: deleteDialog.request,
      confirmDeleteDialog: () => answerDelete(true),
      cancelDeleteDialog: () => answerDelete(false),
      conflictRequest: conflictDialog.request,
      resolveConflictDialog: (resolution) => answerConflict(resolution),
      cancelConflictDialog: () => answerConflict(null),
    }),
    [answerConflict, answerDelete, conflictDialog.request, deleteDialog.request]
  );

  return (
    <ExplorerCommandsContext.Provider value={commandsValue}>
      <ExplorerDialogsContext.Provider value={dialogsValue}>
        {children}
      </ExplorerDialogsContext.Provider>
    </ExplorerCommandsContext.Provider>
  );
}

/** 获取当前实例的命令表、配置和改名流程 */
export function useExplorerCommands(): ExplorerCommandsValue {
  const ctx = useContext(ExplorerCommandsContext);
  if (!ctx) {
    throw new Error("useExplorerCommands 必须在 <ExplorerOperationsProvider> 内部使用");
  }
  return ctx;
}

/** 获取删除确认、同名冲突弹窗的状态 */
export function useExplorerDialogs(): ExplorerDialogsValue {
  const ctx = useContext(ExplorerDialogsContext);
  if (!ctx) {
    throw new Error("useExplorerDialogs 必须在 <ExplorerOperationsProvider> 内部使用");
  }
  return ctx;
}

const EMPTY_CTX: ActionContext = {};

/**
 * 订阅单条命令：`enabled` 跟随 store 变化，`run` 按调用时传入的上下文执行。
 */
export function useExplorerCommand(
  name: ExplorerCommandName,
  ctx: ActionContext = EMPTY_CTX
): { enabled: boolean; run: (override?: ActionContext) => unknown } {
  const { commands, config, tagSelectAllEnabled } = useExplorerCommands();
  const command = commands[name];
  const storeEnabled = useFinderStore((state) => command.isEnabled(state, config, ctx));
  const enabled =
    name === "selectAll" && tagSelectAllEnabled !== null ? tagSelectAllEnabled : storeEnabled;
  const run = useCallback(
    (override?: ActionContext) => command.run(override ?? ctx),
    [command, ctx]
  );
  return { enabled, run };
}
