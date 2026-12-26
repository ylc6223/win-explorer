import { ChevronRightRegular, DismissRegular, FolderRegular } from "@fluentui/react-icons";
import {
  isRoot,
  isSameOrAncestor,
  normalizePath,
  selectBreadcrumbs,
  selectChildren,
  selectDirectory,
  selectItem,
  selectLocation,
  sortItems,
} from "@win-explorer/core";
import {
  LubanButton,
  LubanDropdownMenu,
  LubanDropdownMenuContent,
  LubanDropdownMenuItem,
  LubanDropdownMenuTrigger,
  LubanInput,
  cn,
} from "@win-explorer/ui/luban";
import {
  type KeyboardEvent,
  type MouseEvent,
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { useFinderStore, useFinderStoreApi, useLubanView } from "../../context";
import { useExplorerNotify } from "../../context/ExplorerToastContext";

const DROPDOWN_SORT = { column: "name", direction: "ascending" } as const;

export interface AddressBarHandle {
  /** 切入地址栏路径编辑态并自动聚焦全选 */
  enterEditMode: () => void;
}

export interface AddressBarProps {
  /** 命令式句柄（供快捷键 Alt+D / Ctrl+L 触发编辑态） */
  ref?: Ref<AddressBarHandle>;
  /** 按 Esc 取消编辑或完成跳转后，将焦点交回主内容区 */
  onRestoreFocus?: () => void;
  className?: string;
}

interface BreadcrumbChevronMenuProps {
  path: string;
  currentPath: string;
  onNavigate: (targetPath: string) => void;
}

function BreadcrumbChevronMenu({ path, currentPath, onNavigate }: BreadcrumbChevronMenuProps) {
  const storeApi = useFinderStoreApi();
  const [open, setOpen] = useState(false);

  const directory = useFinderStore((s) => selectDirectory(s, path));
  const rawChildren = useFinderStore((s) => selectChildren(s, path));
  const showHidden = useFinderStore((s) => s.showHidden);
  const isHidden = useFinderStore((s) => s.isHidden);

  const subDirectories = useMemo(() => {
    const dirs = rawChildren.filter(
      (child) => child.kind === "directory" && (showHidden || !isHidden(child))
    );
    return sortItems(dirs, DROPDOWN_SORT, true);
  }, [rawChildren, showHidden, isHidden]);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      setOpen(nextOpen);
      if (!nextOpen) return;
      const state = storeApi.getState();
      const cached = selectDirectory(state, path);
      if (!cached || cached.status !== "loaded" || cached.stale) {
        void state.loadDirectory(path);
      }
    },
    [path, storeApi]
  );

  const isLoading = directory?.status === "loading" && subDirectories.length === 0;
  const hasError = Boolean(directory?.error) && subDirectories.length === 0;

  return (
    <LubanDropdownMenu open={open} onOpenChange={handleOpenChange}>
      <LubanDropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="展开子目录"
          onClick={(event) => event.stopPropagation()}
          className="le-focus-ring le:flex le:size-5 le:shrink-0 le:cursor-pointer le:items-center le:justify-center le:rounded-luban-6 le:border-0 le:bg-transparent le:text-luban-hint le:transition-colors le:duration-150 le:hover:bg-luban-hover le:hover:text-luban-primary"
        >
          <ChevronRightRegular className="le:size-3" />
        </button>
      </LubanDropdownMenuTrigger>
      <LubanDropdownMenuContent
        align="start"
        sideOffset={4}
        className="le:max-h-[300px] le:min-w-[140px]"
      >
        {isLoading ? (
          <LubanDropdownMenuItem disabled>正在加载...</LubanDropdownMenuItem>
        ) : hasError ? (
          <LubanDropdownMenuItem disabled>无法加载目录</LubanDropdownMenuItem>
        ) : subDirectories.length === 0 ? (
          <LubanDropdownMenuItem disabled>此文件夹为空</LubanDropdownMenuItem>
        ) : (
          subDirectories.map((child) => {
            const isInCurrentChain = isSameOrAncestor(child.path, currentPath);
            return (
              <LubanDropdownMenuItem
                key={child.path}
                onSelect={() => onNavigate(child.path)}
                className={cn(isInCurrentChain && "le:font-semibold")}
              >
                {child.name}
              </LubanDropdownMenuItem>
            );
          })
        )}
      </LubanDropdownMenuContent>
    </LubanDropdownMenu>
  );
}

/**
 * LUBAN 顶部路径栏（分段面包屑 / 点击空白切换编辑态 / 子目录展开 / 标签筛选提示）。
 */
export function AddressBar({ ref, onRestoreFocus, className }: AddressBarProps) {
  const storeApi = useFinderStoreApi();
  const notify = useExplorerNotify();
  const breadcrumbs = useFinderStore((s) => selectBreadcrumbs(s));
  const currentPath = useFinderStore((s) => s.currentPath);
  const { tags, activeTagId, setActiveTagId } = useLubanView();

  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(currentPath);
  const inputRef = useRef<HTMLInputElement>(null);
  const validationSeqRef = useRef(0);

  const activeTag = useMemo(
    () => (activeTagId ? (tags.find((t) => t.id === activeTagId) ?? null) : null),
    [activeTagId, tags]
  );

  const enterEditMode = useCallback(() => {
    const latestPath = storeApi.getState().currentPath;
    setDraft(latestPath);
    setIsEditing(true);
  }, [storeApi]);

  useImperativeHandle(
    ref,
    () => ({
      enterEditMode,
    }),
    [enterEditMode]
  );

  useEffect(() => {
    if (!isEditing) return;
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    input.select();
  }, [isEditing]);

  useEffect(() => {
    validationSeqRef.current += 1;
    setIsEditing(false);
    setDraft(currentPath);
  }, [currentPath]);

  const handleNavigate = useCallback(
    (targetPath: string) => {
      setActiveTagId(null);
      void storeApi.getState().navigate(targetPath);
    },
    [setActiveTagId, storeApi]
  );

  const exitEditMode = useCallback(
    (restoreFocus: boolean) => {
      validationSeqRef.current += 1;
      setIsEditing(false);
      if (restoreFocus) {
        onRestoreFocus?.();
      }
    },
    [onRestoreFocus]
  );

  const handleBlur = useCallback(() => {
    exitEditMode(false);
  }, [exitEditMode]);

  const validateAndNavigate = useCallback(
    async (rawInput: string) => {
      const trimmed = rawInput.trim();
      if (!trimmed) {
        exitEditMode(true);
        return;
      }

      const normalized = normalizePath(trimmed.replace(/\\/g, "/"));
      const state = storeApi.getState();

      if (normalized === state.currentPath) {
        setActiveTagId(null);
        exitEditMode(true);
        return;
      }

      if (isRoot(normalized)) {
        setActiveTagId(null);
        exitEditMode(true);
        void state.navigate("/");
        return;
      }

      const cachedDir = selectDirectory(state, normalized);
      if (cachedDir && !cachedDir.error && cachedDir.status !== "loading") {
        setActiveTagId(null);
        exitEditMode(true);
        void state.navigate(normalized);
        return;
      }

      const cachedItem = selectItem(state, normalized);
      if (cachedItem) {
        if (cachedItem.kind === "directory") {
          setActiveTagId(null);
          exitEditMode(true);
          void state.navigate(normalized);
          return;
        }
        notify("error", `“${trimmed}”不是文件夹，请检查路径后重试`);
        inputRef.current?.focus();
        return;
      }

      const adapter = selectLocation(state)?.adapter;
      if (!adapter) {
        notify("error", `找不到路径“${trimmed}”，请检查拼写后重试`);
        inputRef.current?.focus();
        return;
      }

      const seq = ++validationSeqRef.current;
      try {
        if (adapter.stat) {
          const item = await adapter.stat(normalized);
          if (validationSeqRef.current !== seq) return;
          if (!item) {
            notify("error", `找不到路径“${trimmed}”，请检查拼写后重试`);
            inputRef.current?.focus();
            return;
          }
          if (item.kind !== "directory") {
            notify("error", `“${trimmed}”不是文件夹，请检查路径后重试`);
            inputRef.current?.focus();
            return;
          }
        } else {
          await adapter.list(normalized);
          if (validationSeqRef.current !== seq) return;
        }
      } catch {
        if (validationSeqRef.current !== seq) return;
        notify("error", `找不到路径“${trimmed}”，请检查拼写后重试`);
        inputRef.current?.focus();
        return;
      }

      setActiveTagId(null);
      exitEditMode(true);
      void storeApi.getState().navigate(normalized);
    },
    [exitEditMode, notify, setActiveTagId, storeApi]
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.nativeEvent.isComposing) return;

      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        exitEditMode(true);
        return;
      }

      if (event.key === "Enter") {
        event.preventDefault();
        event.stopPropagation();
        void validateAndNavigate(draft);
      }
    },
    [draft, exitEditMode, validateAndNavigate]
  );

  const handleBackgroundClick = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (event.target === event.currentTarget) {
        enterEditMode();
      }
    },
    [enterEditMode]
  );

  if (isEditing) {
    return (
      <LubanInput
        ref={inputRef}
        data-slot="address-bar-input"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
        aria-label="地址栏路径输入"
        trailingSlot={
          draft.length > 0 ? (
            <LubanButton
              variant="ghost"
              size="icon-sm"
              tabIndex={-1}
              aria-label="清空路径"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setDraft("");
                inputRef.current?.focus();
              }}
              className="le:size-6 le:text-luban-hint le:hover:text-luban-primary"
            >
              <DismissRegular className="le:size-3.5" />
            </LubanButton>
          ) : undefined
        }
        wrapperClassName={cn("le:min-w-0 le:flex-1", className)}
      />
    );
  }

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: 路径栏编辑态已支持 Alt+D / Ctrl+L 键盘进入，此处为点击空白快捷入口
    <div
      data-slot="address-bar"
      aria-label="地址栏"
      onClick={handleBackgroundClick}
      className={cn(
        "le:flex le:h-[var(--luban-size-32)] le:min-w-0 le:flex-1 le:cursor-text le:items-center le:gap-1 le:overflow-hidden le:rounded-luban-8 le:border le:border-solid le:border-luban-divider le:bg-luban-content le:px-2",
        className
      )}
    >
      {activeTag ? (
        <div
          data-slot="active-tag-chip"
          className="le:flex le:min-w-0 le:items-center le:gap-1.5 le:rounded-luban-6 le:bg-luban-selected le:px-2 le:py-0.5 le:text-luban-accent"
        >
          <span
            aria-hidden="true"
            className="le:size-2 le:shrink-0 le:rounded-full"
            style={{ backgroundColor: activeTag.color }}
          />
          <span className="le-text-current le:truncate">标签：{activeTag.name}</span>
          <button
            type="button"
            aria-label="清除标签筛选"
            onClick={(event) => {
              event.stopPropagation();
              setActiveTagId(null);
            }}
            className="le-focus-ring le:flex le:size-4 le:shrink-0 le:cursor-pointer le:items-center le:justify-center le:rounded-full le:border-0 le:bg-transparent le:text-luban-accent le:hover:bg-luban-hover"
          >
            <DismissRegular className="le:size-3" />
          </button>
        </div>
      ) : (
        <>
          <FolderRegular className="le:size-4 le:shrink-0 le:text-luban-secondary" />
          <nav
            aria-label="面包屑导航"
            className="le:flex le:min-w-0 le:items-center le:gap-0.5 le:overflow-hidden"
          >
            {breadcrumbs.map((crumb, index) => (
              <div key={crumb.path} className="le:flex le:min-w-0 le:shrink-0 le:items-center">
                <button
                  type="button"
                  data-slot="breadcrumb-item"
                  aria-current={crumb.isCurrent ? "location" : undefined}
                  onClick={(event) => {
                    event.stopPropagation();
                    handleNavigate(crumb.path);
                  }}
                  className={cn(
                    "le-focus-ring le:flex le:h-6 le:cursor-pointer le:items-center le:rounded-luban-6 le:border-0 le:bg-transparent le:px-1.5 le:whitespace-nowrap le:transition-colors le:duration-150 le:hover:bg-luban-hover",
                    crumb.isCurrent
                      ? "le-text-current le:text-luban-primary"
                      : "le-text-body le:text-luban-secondary le:hover:text-luban-primary"
                  )}
                >
                  {crumb.isRoot ? "全部文件" : crumb.name}
                </button>
                {index < breadcrumbs.length && (
                  <BreadcrumbChevronMenu
                    path={crumb.path}
                    currentPath={currentPath}
                    onNavigate={handleNavigate}
                  />
                )}
              </div>
            ))}
          </nav>
        </>
      )}
    </div>
  );
}
