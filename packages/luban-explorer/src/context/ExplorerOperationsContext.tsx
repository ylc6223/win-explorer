import {
  type ConflictResolution,
  DEFAULT_CONFIG,
  type FileItem,
  type FinderConfig,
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
  ExplorerCommandContext,
  ExplorerCommandName,
  ExplorerCommandTable,
  PasteConflictRequest,
  TransferTargetRequest,
} from "../commands/types";
import { useCommandTable } from "../commands/useCommandTable";
import {
  type DialogFolderActionResult,
  useDialogFolderActions,
} from "../commands/useDialogFolderActions";
import { type RenameCommitResult, useInlineRename } from "../commands/useInlineRename";
import { useExplorerError } from "../errors/ExplorerErrorContext";
import { useDisplayedItems } from "../hooks/useDisplayedItems";
import { useLatestRef } from "../hooks/useLatestRef";
import { useExplorerOpenFile } from "./ExplorerEventsContext";
import { useExplorerTags } from "./ExplorerTagsContext";
import { useExplorerNotify } from "./ExplorerToastContext";
import {
  useExplorerAdapter,
  useFinderStore,
  useFinderStoreApi,
  useNotifyMutation,
} from "./FinderStoreContext";

export type { RenameCommitResult };

/** 命令表和改名流程，引用在实例生命周期内尽量稳定，弹窗开关不会让使用方重新渲染 */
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

/** 供 `<ExplorerDialogs />` 消费的完整弹窗状态与目录维护回调 */
export interface ExplorerDialogsValue {
  tagManager: "list" | "new" | null;
  closeTagManager: () => void;
  hasOpenDialog: boolean;
  deleteDialogItems: readonly FileItem[] | null;
  confirmDeleteDialog: () => void;
  cancelDeleteDialog: () => void;
  conflictRequest: PasteConflictRequest | null;
  resolveConflictDialog: (resolution: ConflictResolution) => void;
  cancelConflictDialog: () => void;
  transferTargetRequest: TransferTargetRequest | null;
  confirmTransferTargetDialog: (destPath: string) => void;
  cancelTransferTargetDialog: () => void;
  createFolderInDirectory: (
    parentPath: string,
    rawName: string
  ) => Promise<DialogFolderActionResult>;
  renameFolderInDirectory: (path: string, rawName: string) => Promise<DialogFolderActionResult>;
  deleteFolderInDirectory: (path: string) => Promise<boolean>;
}

const ExplorerCommandsContext = createContext<ExplorerCommandsValue | null>(null);
const ExplorerDialogsContext = createContext<ExplorerDialogsValue | null>(null);
const ExplorerDialogOpenContext = createContext<boolean>(false);

/** 用一个“等用户回答”的 Promise 驱动确认弹窗 */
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
 * 当前实例的命令表与弹窗状态装配层。
 * 写操作具体实现归属 `commands/`，弹窗 UI 渲染归属 `<ExplorerDialogs />`。
 */
export function ExplorerOperationsProvider({
  config = DEFAULT_CONFIG,
  children,
}: ExplorerOperationsProviderProps) {
  const storeApi = useFinderStoreApi();
  const notify = useExplorerNotify();
  const reportError = useExplorerError();
  const openFile = useExplorerOpenFile();
  const adapterRef = useLatestRef(useExplorerAdapter());
  const { setActiveTagId, refreshActiveTag } = useExplorerTags();
  const { items: displayedItems, isTagMode } = useDisplayedItems();

  const displayedItemsRef = useLatestRef<readonly FileItem[]>(displayedItems);
  const isTagModeRef = useLatestRef(isTagMode);
  const getDisplayedItems = useCallback(() => displayedItemsRef.current, [displayedItemsRef]);
  const clearActiveTag = useCallback(() => setActiveTagId(null), [setActiveTagId]);
  const tagSelectAllEnabled = isTagMode ? displayedItems.length > 0 : null;

  const mergedConfig = useMemo<FinderConfig>(
    () => ({ ...config, onOpen: config.onOpen ?? openFile }),
    [config, openFile]
  );
  const configRef = useLatestRef(mergedConfig);

  const deleteDialog = usePendingAnswer<readonly FileItem[], boolean>(false);
  const conflictDialog = usePendingAnswer<PasteConflictRequest, ConflictResolution | null>(null);
  const transferTargetDialog = usePendingAnswer<TransferTargetRequest, string | null>(null);

  const [tagManager, setTagManager] = useState<"list" | "new" | null>(null);
  const notifyMutation = useNotifyMutation();
  const commands = useCommandTable({
    setTagManager,
    setActiveTagId,
    notifyMutation,
    storeApi,
    configRef,
    adapterRef,
    displayedItemsRef,
    isTagModeRef,
    clearActiveTag,
    refreshActiveTag,
    notify,
    reportError,
    confirmDelete: deleteDialog.ask,
    resolveConflicts: conflictDialog.ask,
    selectTransferTarget: transferTargetDialog.ask,
  });

  const { commitRename, cancelRename } = useInlineRename(storeApi);
  const { createFolderInDirectory, renameFolderInDirectory, deleteFolderInDirectory } =
    useDialogFolderActions(storeApi);

  const hasOpenDialog =
    tagManager !== null ||
    Boolean(deleteDialog.request?.length) ||
    Boolean(conflictDialog.request) ||
    Boolean(transferTargetDialog.request);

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
  const { answer: answerTransferTarget } = transferTargetDialog;
  const dialogsValue = useMemo<ExplorerDialogsValue>(
    () => ({
      hasOpenDialog,
      tagManager,
      closeTagManager: () => setTagManager(null),
      deleteDialogItems: deleteDialog.request,
      confirmDeleteDialog: () => answerDelete(true),
      cancelDeleteDialog: () => answerDelete(false),
      conflictRequest: conflictDialog.request,
      resolveConflictDialog: (resolution) => answerConflict(resolution),
      cancelConflictDialog: () => answerConflict(null),
      transferTargetRequest: transferTargetDialog.request,
      confirmTransferTargetDialog: (destPath) => answerTransferTarget(destPath),
      cancelTransferTargetDialog: () => answerTransferTarget(null),
      createFolderInDirectory,
      renameFolderInDirectory,
      deleteFolderInDirectory,
    }),
    [
      tagManager,
      answerConflict,
      answerDelete,
      answerTransferTarget,
      conflictDialog.request,
      createFolderInDirectory,
      deleteDialog.request,
      deleteFolderInDirectory,
      hasOpenDialog,
      renameFolderInDirectory,
      transferTargetDialog.request,
    ]
  );

  return (
    <ExplorerCommandsContext.Provider value={commandsValue}>
      <ExplorerDialogOpenContext.Provider value={hasOpenDialog}>
        <ExplorerDialogsContext.Provider value={dialogsValue}>
          {children}
        </ExplorerDialogsContext.Provider>
      </ExplorerDialogOpenContext.Provider>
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

/** 获取完整的弹窗状态与目录操作回调（供 `<ExplorerDialogs />` 使用） */
export function useExplorerDialogs(): ExplorerDialogsValue {
  const ctx = useContext(ExplorerDialogsContext);
  if (!ctx) {
    throw new Error("useExplorerDialogs 必须在 <ExplorerOperationsProvider> 内部使用");
  }
  return ctx;
}

/** 仅订阅当前是否有操作弹窗打开（供快捷键拦截使用，避免订阅完整弹窗状态） */
export function useHasOpenDialog(): boolean {
  return useContext(ExplorerDialogOpenContext);
}

const EMPTY_CTX: ExplorerCommandContext = {};

/**
 * 订阅单条命令：`enabled` 跟随 store 变化，`run` 按调用时传入的上下文执行。
 */
export function useExplorerCommand(
  name: ExplorerCommandName,
  ctx: ExplorerCommandContext = EMPTY_CTX
): { enabled: boolean; run: (override?: ExplorerCommandContext) => unknown } {
  const { commands, config, tagSelectAllEnabled } = useExplorerCommands();
  const command = commands[name];
  const storeEnabled = useFinderStore((state) => command.isEnabled(state, config, ctx));
  const enabled =
    name === "selectAll" && tagSelectAllEnabled !== null ? tagSelectAllEnabled : storeEnabled;
  const run = useCallback(
    (override?: ExplorerCommandContext) => command.run(override ?? ctx),
    [command, ctx]
  );
  return { enabled, run };
}
