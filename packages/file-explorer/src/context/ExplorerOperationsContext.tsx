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
import type { ExplorerCommandName, ExplorerCommandTable } from "../commands/types";
import { useCommandTable } from "../commands/useCommandTable";
import type { PasteConflictRequest } from "../components/dialogs/ConflictResolutionDialog";
import { useExplorerError } from "../errors/ExplorerErrorContext";
import { asFinderError, describeErrorReason } from "../errors/messages";
import { useExplorerNotify } from "./ExplorerToastContext";
import { useFinderStore, useFinderStoreApi } from "./FinderStoreContext";

export interface RenameCommitResult {
  ok: boolean;
  error?: string;
}

/** 命令表和改名流程，引用在实例生命周期内固定，弹窗开关不会让使用方重新渲染 */
export interface ExplorerCommandsValue {
  /** 当前实例的命令表，命令栏、右键菜单、快捷键都从这里取 */
  commands: ExplorerCommandTable;
  /** 判断命令是否可用时传给 `isEnabled` 的配置（来自 Props） */
  config: FinderConfig;
  /** 提交原地重命名（校验和同名检测由 core 完成） */
  commitRename: (path: string, newName: string) => Promise<RenameCommitResult>;
  /** 取消原地重命名 */
  cancelRename: () => void;
}

/** 删除确认和同名冲突两个弹窗的状态，只有布局层和键盘 Hook 读取 */
export interface ExplorerDialogsValue {
  /** 当前是否有模态弹窗打开（供键盘 Hook 暂停列表快捷键） */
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

/** 用一个“等用户回答”的 Promise 驱动弹窗：打开时返回 Promise，关闭时用答案兑现它 */
function usePendingAnswer<TRequest, TAnswer>(cancelled: TAnswer) {
  const [request, setRequest] = useState<TRequest | null>(null);
  const resolverRef = useRef<((answer: TAnswer) => void) | null>(null);

  const ask = useCallback(
    (next: TRequest): Promise<TAnswer> => {
      // 已有未回答的弹窗时先按取消处理，避免旧 Promise 一直挂着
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
  /** 选择模式等配置，缺省使用 core 的 `DEFAULT_CONFIG` */
  config?: FinderConfig;
  children: ReactNode;
}

/**
 * 当前实例的命令表与弹窗边界。
 * 命令栏、右键菜单、快捷键都只说“执行哪条命令、对象是谁”，具体逻辑只在命令表里写一次。
 */
export function ExplorerOperationsProvider({
  config = DEFAULT_CONFIG,
  children,
}: ExplorerOperationsProviderProps) {
  const storeApi = useFinderStoreApi();
  const notify = useExplorerNotify();
  const reportError = useExplorerError();
  const configRef = useRef(config);
  configRef.current = config;

  const deleteDialog = usePendingAnswer<readonly FileItem[], boolean>(false);
  const conflictDialog = usePendingAnswer<PasteConflictRequest, ConflictResolution | null>(null);

  const commands = useCommandTable({
    storeApi,
    configRef,
    notify,
    reportError,
    confirmDelete: deleteDialog.ask,
    resolveConflicts: conflictDialog.ask,
  });

  const commitRename = useCallback(
    async (path: string, rawName: string): Promise<RenameCommitResult> => {
      // 名称校验、去空格和同名检测都由 core 的 rename 按 windows 规则完成，这里只负责翻译结果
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
    () => ({ commands, config, commitRename, cancelRename }),
    [commands, config, commitRename, cancelRename]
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
 * 不传 `ctx` 时作用于当前选区。
 */
export function useExplorerCommand(
  name: ExplorerCommandName,
  ctx: ActionContext = EMPTY_CTX
): { enabled: boolean; run: (override?: ActionContext) => unknown } {
  const { commands, config } = useExplorerCommands();
  const command = commands[name];
  const enabled = useFinderStore((state) => command.isEnabled(state, config, ctx));
  const run = useCallback(
    (override?: ActionContext) => command.run(override ?? ctx),
    [command, ctx]
  );
  return { enabled, run };
}
