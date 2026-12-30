import {
  type FileItem,
  dirname,
  normalizePath,
  selectChildren,
  selectDirectory,
  selectItem,
  sortItems,
} from "@win-explorer/core";
import {
  LubanButton,
  LubanContextMenu,
  LubanContextMenuCheckboxItem,
  LubanContextMenuContent,
  LubanContextMenuItem,
  LubanContextMenuSeparator,
  LubanContextMenuTrigger,
  LubanDialog,
  LubanDialogContent,
  LubanDialogHeader,
  LubanDialogTitle,
  LubanFileIcon,
  LubanIcon,
  LubanInput,
  cn,
} from "@win-explorer/ui/luban";
import {
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { TransferTargetRequest } from "../../commands/types";
import { isLubanHidden, useFinderStore, useFinderStoreApi } from "../../context";
import { isEditableTarget } from "../../utils/dom";

export type FolderMutationResult = { ok: true; item: FileItem } | { ok: false; error: string };

export interface TransferTargetDialogProps {
  request: TransferTargetRequest | null;
  onConfirm: (destPath: string) => void;
  onCancel: () => void;
  onCreateFolder: (parentPath: string, name: string) => Promise<FolderMutationResult>;
  onRenameFolder: (path: string, name: string) => Promise<FolderMutationResult>;
  onDeleteFolder: (path: string) => Promise<boolean>;
  onCloseAutoFocus?: () => void;
}

const DEFAULT_NEW_FOLDER_NAME = "新建文件夹";

/**
 * 校验目标目录是否合法：禁止将文件夹复制到或移动到它自己或它的子目录下。
 */
export function getTransferDestinationError(
  sourcePaths: readonly string[],
  destPath: string | null,
  mode: "copy" | "move"
): string | null {
  if (!destPath) return "请选择目标文件夹";
  const normalizedDest = normalizePath(destPath);
  const verb = mode === "move" ? "移动" : "复制";

  for (const rawSource of sourcePaths) {
    const src = normalizePath(rawSource);
    if (normalizedDest === src || normalizedDest.startsWith(src === "/" ? "/" : `${src}/`)) {
      return `不能将项目${verb}到它自己或它的子文件夹中`;
    }
  }
  return null;
}

function isDescendantOrSelf(path: string, target: string | null): boolean {
  if (!target) return false;
  const a = normalizePath(path);
  const b = normalizePath(target);
  if (a === b) return true;
  return b.startsWith(a === "/" ? "/" : `${a}/`);
}

/** 收集目标路径的全部祖先目录（不含 "/" 自身），用于自动展开到目标路径 */
function collectAncestorPaths(path: string): string[] {
  const normalized = normalizePath(path);
  if (normalized === "/") return [];
  const parts = normalized.split("/").filter(Boolean);
  const ancestors: string[] = [];
  let acc = "";
  for (let i = 0; i < parts.length - 1; i++) {
    acc += `/${parts[i]}`;
    ancestors.push(acc);
  }
  return ancestors;
}

interface InlineFolderNameInputProps {
  initialValue: string;
  ariaLabel: string;
  onCommit: (name: string) => Promise<FolderMutationResult>;
  onCancel: () => void;
}

/**
 * 目录树内就地命名输入框（复用于“树内就地新建”与“树内重命名”）：
 * - 自动聚焦并全选文字；
 * - Enter 或失焦自动提交，Esc 仅取消编辑，非法名/重名紧贴下方显示错误浮层并保持编辑态。
 */
function InlineFolderNameInput({
  initialValue,
  ariaLabel,
  onCommit,
  onCancel,
}: InlineFolderNameInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);
  const cancelledRef = useRef(false);
  const composingRef = useRef(false);
  const mountedRef = useRef(true);
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    input.setSelectionRange(0, input.value.length);
  }, []);

  const handleCommit = useCallback(async () => {
    if (submittingRef.current || cancelledRef.current) return;
    submittingRef.current = true;
    const result = await onCommit(value);
    submittingRef.current = false;
    if (!mountedRef.current || cancelledRef.current) return;
    if (!result.ok) {
      setError(result.error || "名称无效");
      requestAnimationFrame(() => {
        if (mountedRef.current) {
          inputRef.current?.focus();
        }
      });
    }
  }, [onCommit, value]);

  const handleCancel = useCallback(() => {
    cancelledRef.current = true;
    onCancel();
  }, [onCancel]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      event.stopPropagation();
      if (event.nativeEvent.isComposing || composingRef.current || event.keyCode === 229) {
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        void handleCommit();
      } else if (event.key === "Escape") {
        event.preventDefault();
        handleCancel();
      }
    },
    [handleCancel, handleCommit]
  );

  const stopBubble = useCallback((event: MouseEvent<HTMLElement> | PointerEvent<HTMLElement>) => {
    event.stopPropagation();
  }, []);

  return (
    <span className="le:relative le:inline-flex le:min-w-0 le:max-w-[220px] le:flex-1">
      <input
        ref={inputRef}
        type="text"
        aria-label={ariaLabel}
        aria-invalid={error ? "true" : undefined}
        value={value}
        onClick={stopBubble}
        onDoubleClick={stopBubble}
        onPointerDown={stopBubble}
        onChange={(event) => {
          setValue(event.target.value);
          if (error) setError(null);
        }}
        onCompositionStart={() => {
          composingRef.current = true;
        }}
        onCompositionEnd={() => {
          composingRef.current = false;
        }}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          void handleCommit();
        }}
        className={cn(
          "le-text-body le:h-6 le:w-full le:min-w-[80px] le:rounded-[3px] le:border le:border-solid le:bg-luban-content le:px-2 le:text-luban-primary le:outline-none",
          error ? "le:border-luban-danger" : "le:border-luban-accent"
        )}
      />
      {error && (
        <span
          role="alert"
          data-slot="transfer-tree-new-folder-error"
          className="le-text-body le:absolute le:top-full le:left-0 le:z-50 le:mt-1.5 le:flex le:w-max le:max-w-[260px] le:items-center le:gap-1.5 le:rounded-luban-6 le:border le:border-solid le:border-[#f0b8b8] le:bg-luban-content le:px-2.5 le:py-[5px] le:text-left le:whitespace-normal le:text-luban-danger le:shadow-luban-popup"
        >
          <span
            aria-hidden="true"
            className="le:size-1.5 le:shrink-0 le:rounded-full le:bg-luban-danger"
          />
          <span>{error}</span>
        </span>
      )}
    </span>
  );
}

interface TreeBranchProps {
  parentPath: string;
  depth: number;
  expandedPaths: ReadonlySet<string>;
  selectedPath: string | null;
  showHidden: boolean;
  pendingCreateParent: string | null;
  renamingPath: string | null;
  onToggleExpand: (path: string) => void;
  onSelectDir: (path: string) => void;
  onCommitCreateFolder: (parentPath: string, name: string) => Promise<FolderMutationResult>;
  onCancelCreateFolder: () => void;
  onCommitRenameFolder: (path: string, name: string) => Promise<FolderMutationResult>;
  onCancelRenameFolder: () => void;
}

function TreeBranch({
  parentPath,
  depth,
  expandedPaths,
  selectedPath,
  showHidden,
  pendingCreateParent,
  renamingPath,
  onToggleExpand,
  onSelectDir,
  onCommitCreateFolder,
  onCancelCreateFolder,
  onCommitRenameFolder,
  onCancelRenameFolder,
}: TreeBranchProps) {
  const storeApi = useFinderStoreApi();
  const normalizedParent = normalizePath(parentPath);
  const dirState = useFinderStore((s) => selectDirectory(s, normalizedParent));
  const rawChildren = useFinderStore((s) => selectChildren(s, normalizedParent));
  const items = useMemo(() => {
    const visible = showHidden ? rawChildren : rawChildren.filter((item) => !isLubanHidden(item));
    return sortItems(visible, { column: "name", direction: "ascending" }, true);
  }, [rawChildren, showHidden]);

  useEffect(() => {
    if (!dirState || dirState.status === "idle") {
      void storeApi.getState().loadDirectory(normalizedParent);
    }
  }, [dirState, normalizedParent, storeApi]);

  const isCreatingHere = pendingCreateParent === normalizedParent;

  if (dirState?.status === "loading" && items.length === 0 && !isCreatingHere) {
    return (
      <div
        className="le:flex le:h-8 le:items-center le:gap-2 le:text-[12px] le:text-luban-hint"
        style={{ paddingLeft: depth * 24 + 32 }}
      >
        正在加载…
      </div>
    );
  }

  if (items.length === 0 && !isCreatingHere) {
    return (
      <div
        className="le:flex le:h-8 le:items-center le:text-[12px] le:text-luban-hint"
        style={{ paddingLeft: depth * 24 + 32 }}
      >
        （空文件夹）
      </div>
    );
  }

  const branchHasSelected = isCreatingHere || isDescendantOrSelf(normalizedParent, selectedPath);

  return (
    <ul
      role={depth === 0 ? "tree" : "group"}
      aria-label={depth === 0 ? "目标目录树" : undefined}
      className="le:m-0 le:list-none le:p-0"
    >
      {isCreatingHere && (
        <li role="treeitem" aria-selected="true" className="le:relative">
          {depth > 0 && (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  "le:pointer-events-none le:absolute le:top-0 le:bottom-0 le:w-px",
                  branchHasSelected ? "le:bg-luban-accent" : "le:bg-luban-divider"
                )}
                style={{ left: (depth - 1) * 24 + 16 }}
              />
              <span
                aria-hidden="true"
                className={cn(
                  "le:pointer-events-none le:absolute le:top-4 le:h-px le:w-3",
                  branchHasSelected ? "le:bg-luban-accent" : "le:bg-luban-divider"
                )}
                style={{ left: (depth - 1) * 24 + 16 }}
              />
            </>
          )}
          <div
            data-slot="transfer-tree-new-folder-row"
            className="le:flex le:h-8 le:items-center le:gap-2 le:rounded-luban-6 le:bg-luban-selected le:pr-2 le:text-[12px] le:leading-4"
            style={{ paddingLeft: depth * 24 + 8 }}
          >
            <span aria-hidden="true" className="le:size-4 le:shrink-0" />
            <LubanFileIcon entry={{ kind: "directory", name: DEFAULT_NEW_FOLDER_NAME }} size={16} />
            <InlineFolderNameInput
              initialValue={DEFAULT_NEW_FOLDER_NAME}
              ariaLabel="新文件夹名称"
              onCommit={(name) => onCommitCreateFolder(normalizedParent, name)}
              onCancel={onCancelCreateFolder}
            />
          </div>
        </li>
      )}

      {items.map((item) => {
        const isDir = item.kind === "directory";
        const isExpanded = isDir && expandedPaths.has(item.path);
        const isRenaming = isDir && renamingPath === item.path;
        const isSelected =
          isDir && selectedPath === item.path && !pendingCreateParent && !renamingPath;

        return (
          <li
            key={item.path}
            role="treeitem"
            aria-expanded={isDir ? isExpanded : undefined}
            aria-selected={isSelected || isRenaming}
            className="le:relative"
          >
            {depth > 0 && (
              <>
                <span
                  aria-hidden="true"
                  className={cn(
                    "le:pointer-events-none le:absolute le:top-0 le:bottom-0 le:w-px",
                    branchHasSelected ? "le:bg-luban-accent" : "le:bg-luban-divider"
                  )}
                  style={{ left: (depth - 1) * 24 + 16 }}
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    "le:pointer-events-none le:absolute le:top-4 le:h-px le:w-3",
                    branchHasSelected ? "le:bg-luban-accent" : "le:bg-luban-divider"
                  )}
                  style={{ left: (depth - 1) * 24 + 16 }}
                />
              </>
            )}

            <div
              data-slot="transfer-tree-row"
              data-path={item.path}
              data-kind={item.kind}
              data-selected={isSelected || isRenaming ? "true" : "false"}
              tabIndex={isDir ? 0 : undefined}
              onClick={isDir ? () => onSelectDir(item.path) : undefined}
              onContextMenu={isDir ? () => onSelectDir(item.path) : undefined}
              onDoubleClick={isDir ? () => onToggleExpand(item.path) : undefined}
              onKeyDown={
                isDir && !isRenaming
                  ? (event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelectDir(item.path);
                      } else if (
                        (event.key === "ArrowRight" && !isExpanded) ||
                        (event.key === "ArrowLeft" && isExpanded)
                      ) {
                        event.preventDefault();
                        onToggleExpand(item.path);
                      }
                    }
                  : undefined
              }
              className={cn(
                "le-focus-ring le:flex le:h-8 le:items-center le:gap-2 le:rounded-luban-6 le:pr-2 le:text-[12px] le:leading-4 le:select-none le:transition-colors",
                isDir ? "le:cursor-pointer" : "le:cursor-default le:text-luban-primary",
                isSelected || isRenaming
                  ? "le:bg-luban-selected"
                  : isDir && "le:hover:bg-luban-hover"
              )}
              style={{ paddingLeft: depth * 24 + 8 }}
            >
              {isDir ? (
                <button
                  type="button"
                  aria-label={isExpanded ? `收起 ${item.name}` : `展开 ${item.name}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    onToggleExpand(item.path);
                  }}
                  className="le:flex le:size-4 le:shrink-0 le:cursor-pointer le:items-center le:justify-center le:border-0 le:bg-transparent le:p-0 le:text-luban-secondary"
                >
                  <LubanIcon name={isExpanded ? "chevron-down" : "breadcrumb-chevron"} size={12} />
                </button>
              ) : (
                <span aria-hidden="true" className="le:size-4 le:shrink-0" />
              )}

              <LubanFileIcon entry={item} size={16} />
              {isRenaming ? (
                <InlineFolderNameInput
                  initialValue={item.name}
                  ariaLabel="重命名文件夹"
                  onCommit={(name) => onCommitRenameFolder(item.path, name)}
                  onCancel={onCancelRenameFolder}
                />
              ) : (
                <span className="le:min-w-0 le:flex-1 le:truncate">{item.name}</span>
              )}
            </div>

            {isExpanded && (
              <TreeBranch
                parentPath={item.path}
                depth={depth + 1}
                expandedPaths={expandedPaths}
                selectedPath={selectedPath}
                showHidden={showHidden}
                pendingCreateParent={pendingCreateParent}
                renamingPath={renamingPath}
                onToggleExpand={onToggleExpand}
                onSelectDir={onSelectDir}
                onCommitCreateFolder={onCommitCreateFolder}
                onCancelCreateFolder={onCancelCreateFolder}
                onCommitRenameFolder={onCommitRenameFolder}
                onCancelRenameFolder={onCancelRenameFolder}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * LUBAN 风格“复制到 / 移动到”目标目录选择弹窗（对照 Figma E04-A / E04-B）：
 * - 顶部纯图标快捷工具栏：定位根目录/当前目录、新建/重命名/删除、刷新、显示隐藏文件、显示/隐藏路径栏；
 * - 可编辑目标路径输入框（回车直接定位并展开）；
 * - 目录树内就地新建与重命名、右键精简上下文菜单以及防自循环校验。
 */
export function TransferTargetDialog({
  request,
  onConfirm,
  onCancel,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onCloseAutoFocus,
}: TransferTargetDialogProps) {
  const storeApi = useFinderStoreApi();
  const currentPath = useFinderStore((s) => s.currentPath);
  const storeShowHidden = useFinderStore((s) => s.showHidden);
  const canCreateDir = useFinderStore((s) => s.capabilities.createDirectory);
  const canRename = useFinderStore((s) => s.capabilities.move);
  const canDelete = useFinderStore((s) => s.capabilities.delete);
  const open = Boolean(request && request.sourcePaths.length > 0);
  const mode = request?.mode ?? "copy";

  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(() => new Set());
  const [selectedPath, setSelectedPath] = useState<string | null>("/");
  const [showPathBar, setShowPathBar] = useState(true);
  const [pathInputValue, setPathInputValue] = useState("/");
  const [pathInputError, setPathInputError] = useState<string | null>(null);
  const [showHidden, setShowHidden] = useState(storeShowHidden);
  const [pendingCreateParent, setPendingCreateParent] = useState<string | null>(null);
  const [renamingPath, setRenamingPath] = useState<string | null>(null);

  const navigateTreeTo = useCallback(
    (targetPath: string) => {
      const normalized = normalizePath(targetPath);
      const ancestors = collectAncestorPaths(normalized);
      setExpandedPaths((prev) => {
        const next = new Set(prev);
        for (const anc of ancestors) next.add(anc);
        return next;
      });
      setSelectedPath(normalized);
      setPathInputValue(normalized);
      setPathInputError(null);

      const state = storeApi.getState();
      for (const dirPath of ["/", ...ancestors, normalized]) {
        const dir = selectDirectory(state, dirPath);
        if (!dir || dir.status === "idle") {
          void state.loadDirectory(dirPath);
        }
      }
    },
    [storeApi]
  );

  // 每次打开弹窗时重置状态并默认定位到当前打开的目录
  useEffect(() => {
    if (!open) return;
    setShowHidden(storeShowHidden);
    setShowPathBar(true);
    setPendingCreateParent(null);
    setRenamingPath(null);
    setPathInputError(null);
    navigateTreeTo(currentPath);
  }, [currentPath, navigateTreeTo, open, storeShowHidden]);

  const handleToggleExpand = useCallback(
    (path: string) => {
      const normalized = normalizePath(path);
      setExpandedPaths((prev) => {
        const next = new Set(prev);
        if (next.has(normalized)) {
          next.delete(normalized);
        } else {
          next.add(normalized);
          const state = storeApi.getState();
          const dir = selectDirectory(state, normalized);
          if (!dir || dir.status === "idle") {
            void state.loadDirectory(normalized);
          }
        }
        return next;
      });
    },
    [storeApi]
  );

  const handleSelectDir = useCallback((path: string) => {
    const normalized = normalizePath(path);
    setSelectedPath(normalized);
    setPathInputValue(normalized);
    setPathInputError(null);
  }, []);

  const validationError = useMemo(() => {
    if (!request) return null;
    return getTransferDestinationError(request.sourcePaths, selectedPath, request.mode);
  }, [request, selectedPath]);

  const isInlineEditing = Boolean(pendingCreateParent || renamingPath);
  const canModifySelected = Boolean(selectedPath && selectedPath !== "/" && !isInlineEditing);

  const handleStartCreateFolder = useCallback(() => {
    if (!canCreateDir) return;
    const parentPath = normalizePath(selectedPath ?? "/");
    if (parentPath !== "/") {
      setExpandedPaths((prev) => {
        const next = new Set(prev);
        next.add(parentPath);
        return next;
      });
    }
    setRenamingPath(null);
    setPendingCreateParent(parentPath);
  }, [canCreateDir, selectedPath]);

  const handleCancelCreateFolder = useCallback(() => {
    setPendingCreateParent(null);
  }, []);

  const handleCommitCreateFolder = useCallback(
    async (parentPath: string, rawName: string): Promise<FolderMutationResult> => {
      const result = await onCreateFolder(parentPath, rawName);
      if (!result.ok) return result;
      setPendingCreateParent(null);
      const nextPath = normalizePath(result.item.path);
      setSelectedPath(nextPath);
      setPathInputValue(nextPath);
      return result;
    },
    [onCreateFolder]
  );

  const handleStartRename = useCallback(() => {
    if (!canRename || !selectedPath || selectedPath === "/") return;
    setPendingCreateParent(null);
    setRenamingPath(selectedPath);
  }, [canRename, selectedPath]);

  const handleCancelRename = useCallback(() => {
    setRenamingPath(null);
  }, []);

  const handleCommitRename = useCallback(
    async (path: string, rawName: string): Promise<FolderMutationResult> => {
      const result = await onRenameFolder(path, rawName);
      if (!result.ok) return result;
      setRenamingPath(null);
      const nextPath = normalizePath(result.item.path);
      setSelectedPath(nextPath);
      setPathInputValue(nextPath);
      return result;
    },
    [onRenameFolder]
  );

  const handleDeleteSelected = useCallback(async () => {
    if (!canDelete || !selectedPath || selectedPath === "/") return;
    const target = selectedPath;
    const parent = dirname(target);
    const ok = await onDeleteFolder(target);
    if (ok) {
      setSelectedPath(parent);
      setPathInputValue(parent);
    }
  }, [canDelete, onDeleteFolder, selectedPath]);

  const handleRefreshTree = useCallback(() => {
    const state = storeApi.getState();
    const toReload = new Set<string>(["/", ...expandedPaths]);
    if (selectedPath) toReload.add(selectedPath);
    for (const p of toReload) {
      void state.loadDirectory(p, { force: true });
    }
  }, [expandedPaths, selectedPath, storeApi]);

  const handleSubmitPathBar = useCallback(
    async (event: FormEvent) => {
      event.preventDefault();
      const raw = pathInputValue.trim();
      if (!raw) {
        setPathInputError("请输入目标路径");
        return;
      }
      const normalized = normalizePath(raw);
      if (normalized === "/") {
        navigateTreeTo("/");
        return;
      }
      const state = storeApi.getState();
      const parent = dirname(normalized);
      await state.loadDirectory(parent);
      const latest = storeApi.getState();
      const item = selectItem(latest, normalized);
      if (!item || item.kind !== "directory") {
        setPathInputError("找不到该文件夹路径");
        return;
      }
      navigateTreeTo(normalized);
    },
    [navigateTreeTo, pathInputValue, storeApi]
  );

  const handleDialogKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (isEditableTarget(event.target) || isInlineEditing) return;
      if (event.altKey && event.key === "Home") {
        event.preventDefault();
        navigateTreeTo("/");
      } else if (event.altKey && event.key.toLowerCase() === "c") {
        event.preventDefault();
        navigateTreeTo(currentPath);
      } else if (event.key === "F2" && canModifySelected && canRename) {
        event.preventDefault();
        handleStartRename();
      } else if (event.key === "F5") {
        event.preventDefault();
        handleRefreshTree();
      }
    },
    [
      canModifySelected,
      canRename,
      currentPath,
      handleRefreshTree,
      handleStartRename,
      isInlineEditing,
      navigateTreeTo,
    ]
  );

  const handleConfirm = useCallback(() => {
    if (!selectedPath || validationError || isInlineEditing) return;
    onConfirm(selectedPath);
  }, [isInlineEditing, onConfirm, selectedPath, validationError]);

  const title = mode === "move" ? "移动到 请选择目的地..." : "复制到 请选择目的地...";

  return (
    <LubanDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel();
      }}
    >
      <LubanDialogContent
        data-slot="transfer-target-dialog"
        className="le:h-[min(580px,calc(100%-2rem))] le:w-[min(600px,calc(100%-2rem))]"
        onKeyDown={handleDialogKeyDown}
        onEscapeKeyDown={(event) => {
          if (pendingCreateParent) {
            event.preventDefault();
            setPendingCreateParent(null);
          } else if (renamingPath) {
            event.preventDefault();
            setRenamingPath(null);
          }
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onCloseAutoFocus?.();
        }}
      >
        <LubanDialogHeader className="le:h-[44px] le:px-4 le:py-2">
          <LubanDialogTitle className="le:text-[12px] le:leading-4 le:font-normal">
            {title}
          </LubanDialogTitle>
        </LubanDialogHeader>

        {/* 顶部纯图标快捷工具栏（对齐 Figma E04-A） */}
        <div
          data-slot="transfer-dialog-toolbar"
          className="le:flex le:h-9 le:shrink-0 le:items-center le:justify-between le:border-0 le:border-y le:border-solid le:border-luban-divider le:bg-luban-panel le:px-4"
        >
          <div className="le:flex le:items-center le:gap-1">
            <LubanButton
              type="button"
              variant="ghost"
              size="icon"
              aria-label="定位到根目录"
              title="定位到根目录 (Alt+Home)"
              onClick={() => navigateTreeTo("/")}
              className={cn(
                "le:size-7 le:rounded-luban-6",
                selectedPath === "/" && "le:bg-luban-selected"
              )}
            >
              <LubanIcon name="drive" size={16} />
            </LubanButton>
            <LubanButton
              type="button"
              variant="ghost"
              size="icon"
              aria-label="定位到当前目录"
              title="定位到当前目录 (Alt+C)"
              onClick={() => navigateTreeTo(currentPath)}
              className={cn(
                "le:size-7 le:rounded-luban-6",
                selectedPath === normalizePath(currentPath) &&
                  selectedPath !== "/" &&
                  "le:bg-luban-selected"
              )}
            >
              <LubanFileIcon entry={{ kind: "directory" }} size={16} />
            </LubanButton>

            <span aria-hidden="true" className="le:mx-1 le:h-3.5 le:w-px le:bg-luban-divider" />

            <LubanButton
              type="button"
              variant="ghost"
              size="icon"
              aria-label="工具栏新建文件夹"
              title="新建文件夹"
              disabled={!canCreateDir || isInlineEditing}
              onClick={handleStartCreateFolder}
              className="le:size-7 le:rounded-luban-6"
            >
              <LubanIcon name="folder-new" size={16} />
            </LubanButton>
            <LubanButton
              type="button"
              variant="ghost"
              size="icon"
              aria-label="重命名文件夹"
              title="重命名 (F2)"
              disabled={!canModifySelected || !canRename}
              onClick={handleStartRename}
              className="le:size-7 le:rounded-luban-6"
            >
              <LubanIcon name="rename" size={16} />
            </LubanButton>
            <LubanButton
              type="button"
              variant="ghost"
              size="icon"
              aria-label="删除文件夹"
              title="删除"
              disabled={!canModifySelected || !canDelete}
              onClick={() => void handleDeleteSelected()}
              className="le:size-7 le:rounded-luban-6"
            >
              <LubanIcon name="delete" size={16} />
            </LubanButton>

            <span aria-hidden="true" className="le:mx-1 le:h-3.5 le:w-px le:bg-luban-divider" />

            <LubanButton
              type="button"
              variant="ghost"
              size="icon"
              aria-label="刷新目录树"
              title="刷新 (F5)"
              onClick={handleRefreshTree}
              className="le:size-7 le:rounded-luban-6"
            >
              <LubanIcon name="nav-refresh" size={16} />
            </LubanButton>
            <LubanButton
              type="button"
              variant="ghost"
              size="icon"
              aria-label="显示隐藏文件"
              aria-pressed={showHidden}
              title={showHidden ? "隐藏隐藏文件" : "显示隐藏文件"}
              onClick={() => setShowHidden((prev) => !prev)}
              className={cn("le:size-7 le:rounded-luban-6", showHidden && "le:bg-luban-selected")}
            >
              <LubanIcon name={showHidden ? "hidden-file-active" : "hidden-file"} size={16} />
            </LubanButton>
          </div>

          <button
            type="button"
            onClick={() => setShowPathBar((prev) => !prev)}
            className="le-focus-ring le:cursor-pointer le:rounded-luban-6 le:border-0 le:bg-transparent le:px-1.5 le:py-1 le:text-[12px] le:leading-4 le:text-luban-accent le:hover:bg-luban-hover"
          >
            {showPathBar ? "隐藏路径" : "显示路径"}
          </button>
        </div>

        <div className="le:flex le:min-h-0 le:flex-1 le:flex-col le:gap-2 le:px-4 le:pt-2.5 le:pb-2">
          {/* 可编辑的目标路径栏 */}
          {showPathBar && (
            <form
              onSubmit={(event) => void handleSubmitPathBar(event)}
              className="le:flex le:flex-col le:gap-1"
            >
              <LubanInput
                aria-label="目标路径"
                value={pathInputValue}
                onChange={(event) => {
                  setPathInputValue(event.target.value);
                  if (pathInputError) setPathInputError(null);
                }}
                className="le:h-8 le:rounded-luban-6 le:border-luban-divider le:text-[12px]"
              />
              {pathInputError && (
                <p role="alert" className="le:m-0 le:text-[12px] le:text-luban-danger">
                  {pathInputError}
                </p>
              )}
            </form>
          )}

          {/* 目录树（含右键精简菜单，对齐 E04-B） */}
          <LubanContextMenu>
            <LubanContextMenuTrigger asChild>
              <div
                data-slot="transfer-tree-container"
                className="le-scroll le:min-h-0 le:flex-1 le:overflow-y-auto le:rounded-luban-8 le:border le:border-solid le:border-luban-divider le:bg-luban-content le:p-2"
              >
                <button
                  type="button"
                  data-slot="transfer-tree-root"
                  data-selected={selectedPath === "/" && !isInlineEditing ? "true" : "false"}
                  onClick={() => handleSelectDir("/")}
                  onContextMenu={() => handleSelectDir("/")}
                  className={cn(
                    "le-focus-ring le:mb-1 le:flex le:h-8 le:w-full le:cursor-pointer le:items-center le:gap-2 le:rounded-luban-6 le:border-0 le:bg-transparent le:px-2 le:text-left le:text-[12px] le:leading-4 le:select-none le:transition-colors",
                    selectedPath === "/" && !isInlineEditing
                      ? "le:bg-luban-selected le:font-medium"
                      : "le:hover:bg-luban-hover"
                  )}
                >
                  <LubanIcon name="drive" size={16} />
                  <span className="le:truncate">全部文件（根目录）</span>
                </button>

                <TreeBranch
                  parentPath="/"
                  depth={0}
                  expandedPaths={expandedPaths}
                  selectedPath={selectedPath}
                  showHidden={showHidden}
                  pendingCreateParent={pendingCreateParent}
                  renamingPath={renamingPath}
                  onToggleExpand={handleToggleExpand}
                  onSelectDir={handleSelectDir}
                  onCommitCreateFolder={handleCommitCreateFolder}
                  onCancelCreateFolder={handleCancelCreateFolder}
                  onCommitRenameFolder={handleCommitRename}
                  onCancelRenameFolder={handleCancelRename}
                />
              </div>
            </LubanContextMenuTrigger>

            <LubanContextMenuContent className="le:w-[248px]">
              <LubanContextMenuItem
                icon={<LubanIcon name="drive" size={16} />}
                shortcut="Alt+Home"
                onSelect={() => navigateTreeTo("/")}
              >
                定位到根目录
              </LubanContextMenuItem>
              <LubanContextMenuItem
                icon={<LubanFileIcon entry={{ kind: "directory" }} size={16} />}
                shortcut="Alt+C"
                onSelect={() => navigateTreeTo(currentPath)}
              >
                定位到当前目录
              </LubanContextMenuItem>
              <LubanContextMenuSeparator />
              <LubanContextMenuItem
                icon={<LubanIcon name="folder-new" size={16} />}
                disabled={!canCreateDir || isInlineEditing}
                onSelect={handleStartCreateFolder}
              >
                新建文件夹
              </LubanContextMenuItem>
              <LubanContextMenuItem
                icon={<LubanIcon name="rename" size={16} />}
                shortcut="F2"
                disabled={!canModifySelected || !canRename}
                onSelect={handleStartRename}
              >
                重命名
              </LubanContextMenuItem>
              <LubanContextMenuItem
                icon={<LubanIcon name="delete" size={16} />}
                disabled={!canModifySelected || !canDelete}
                onSelect={() => void handleDeleteSelected()}
                className="le:text-luban-danger"
              >
                删除
              </LubanContextMenuItem>
              <LubanContextMenuSeparator />
              <LubanContextMenuItem
                icon={<LubanIcon name="nav-refresh" size={16} />}
                shortcut="F5"
                onSelect={handleRefreshTree}
              >
                刷新
              </LubanContextMenuItem>
              <LubanContextMenuCheckboxItem
                checked={showHidden}
                onCheckedChange={(checked) => setShowHidden(Boolean(checked))}
              >
                显示隐藏文件
              </LubanContextMenuCheckboxItem>
            </LubanContextMenuContent>
          </LubanContextMenu>

          {validationError && (
            <p role="alert" className="le:m-0 le:text-[12px] le:text-luban-danger">
              {validationError}
            </p>
          )}
        </div>

        <div className="le:flex le:h-[52px] le:shrink-0 le:items-center le:justify-between le:px-4 le:pt-2 le:pb-3">
          <LubanButton
            type="button"
            variant="outline"
            size="md"
            disabled={!canCreateDir || isInlineEditing}
            onMouseDown={(event) => {
              if (isInlineEditing) event.preventDefault();
            }}
            onClick={handleStartCreateFolder}
            className="le:h-8 le:w-[116px] le:gap-2 le:rounded-luban-6 le:border-luban-divider le:bg-luban-panel le:px-3 le:text-[12px] le:font-normal"
          >
            <LubanIcon name="folder-new" size={16} />
            新建文件夹
          </LubanButton>

          <div className="le:flex le:items-center le:gap-3">
            <LubanButton
              type="button"
              variant="outline"
              size="md"
              onMouseDown={(event) => {
                if (isInlineEditing) event.preventDefault();
              }}
              onClick={onCancel}
              className="le:h-8 le:w-[132px] le:rounded-[4px] le:border-luban-divider le:text-[14px] le:font-normal"
            >
              取消
            </LubanButton>
            <LubanButton
              type="button"
              variant="primary"
              size="md"
              disabled={!selectedPath || Boolean(validationError) || isInlineEditing}
              onClick={handleConfirm}
              className="le:h-8 le:w-[132px] le:rounded-[4px] le:text-[14px] le:font-normal"
            >
              确定
            </LubanButton>
          </div>
        </div>
      </LubanDialogContent>
    </LubanDialog>
  );
}
