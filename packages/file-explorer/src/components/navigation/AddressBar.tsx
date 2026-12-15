import { DismissRegular } from "@fluentui/react-icons";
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
  FileIcon,
  WinBreadcrumb,
  type WinBreadcrumbItem,
  WinButton,
  WinDropdownMenu,
  WinDropdownMenuContent,
  WinDropdownMenuItem,
  WinDropdownMenuTrigger,
  WinInput,
  cn,
} from "@win-explorer/ui";
import {
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { useFinderStore, useFinderStoreApi } from "../../context";
import { useExplorerOperations } from "../../context/ExplorerOperationsContext";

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
  /** 要展示子目录的父路径 */
  path: string;
  /** 当前所在路径（用于加粗高亮所在分支） */
  currentPath: string;
  /** 触发按钮（由 WinBreadcrumb 提供的默认箭头按钮） */
  trigger: ReactNode;
  /** 选中子目录后跳转 */
  onNavigate: (targetPath: string) => void;
}

/**
 * 面包屑 `>` 箭头下拉子目录菜单：
 * 打开时按需懒加载该路径的子文件夹，并加粗标出当前路径所在分支。
 */
function BreadcrumbChevronMenu({
  path,
  currentPath,
  trigger,
  onNavigate,
}: BreadcrumbChevronMenuProps) {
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
    <WinDropdownMenu open={open} onOpenChange={handleOpenChange}>
      <WinDropdownMenuTrigger asChild>{trigger}</WinDropdownMenuTrigger>
      <WinDropdownMenuContent
        align="start"
        sideOffset={4}
        className="we:max-h-[320px] we:min-w-[116px]"
      >
        {isLoading ? (
          <WinDropdownMenuItem disabled>正在加载...</WinDropdownMenuItem>
        ) : hasError ? (
          <WinDropdownMenuItem disabled>无法加载目录</WinDropdownMenuItem>
        ) : subDirectories.length === 0 ? (
          <WinDropdownMenuItem disabled>此文件夹为空</WinDropdownMenuItem>
        ) : (
          subDirectories.map((child) => {
            const isInCurrentChain = isSameOrAncestor(child.path, currentPath);
            return (
              <WinDropdownMenuItem
                key={child.path}
                onSelect={() => onNavigate(child.path)}
                className={cn(isInCurrentChain && "we:font-semibold")}
              >
                {child.name}
              </WinDropdownMenuItem>
            );
          })
        )}
      </WinDropdownMenuContent>
    </WinDropdownMenu>
  );
}

/**
 * Win11 地址栏组件：
 * - 常态显示分段面包屑，支持点击 `>` 下拉浏览子目录与点击 `...` 跳转到被折叠的上级目录
 * - 点击右侧空白处或按 Alt+D / Ctrl(Cmd)+L 进入路径编辑态，校验目标存在后再跳转，输错时保留内容与焦点并弹提示
 */
export function AddressBar({ ref, onRestoreFocus, className }: AddressBarProps) {
  const storeApi = useFinderStoreApi();
  const { notify } = useExplorerOperations();
  const breadcrumbs = useFinderStore((s) => selectBreadcrumbs(s));
  const currentPath = useFinderStore((s) => s.currentPath);

  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(currentPath);
  const inputRef = useRef<HTMLInputElement>(null);
  const validationSeqRef = useRef(0);

  const breadcrumbItems = useMemo<WinBreadcrumbItem[]>(
    () =>
      breadcrumbs.map((crumb) => ({
        id: crumb.path,
        label: crumb.isRoot ? "此电脑" : crumb.name,
        isCurrent: crumb.isCurrent,
      })),
    [breadcrumbs]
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

  // 进入编辑态后自动聚焦并全选当前路径文本
  useEffect(() => {
    if (!isEditing) return;
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    input.select();
  }, [isEditing]);

  // 外部目录发生变化时同步退出编辑态并取消未完成的校验
  useEffect(() => {
    validationSeqRef.current += 1;
    setIsEditing(false);
    setDraft(currentPath);
  }, [currentPath]);

  const handleNavigate = useCallback(
    (targetPath: string) => {
      void storeApi.getState().navigate(targetPath);
    },
    [storeApi]
  );

  const handleBreadcrumbClick = useCallback(
    (item: WinBreadcrumbItem) => {
      handleNavigate(item.id);
    },
    [handleNavigate]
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
        exitEditMode(true);
        return;
      }

      if (isRoot(normalized)) {
        exitEditMode(true);
        void state.navigate("/");
        return;
      }

      // 优先利用现有缓存判断，减少冗余请求
      const cachedDir = selectDirectory(state, normalized);
      if (cachedDir && !cachedDir.error && cachedDir.status !== "loading") {
        exitEditMode(true);
        void state.navigate(normalized);
        return;
      }

      const cachedItem = selectItem(state, normalized);
      if (cachedItem) {
        if (cachedItem.kind === "directory") {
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

      exitEditMode(true);
      void storeApi.getState().navigate(normalized);
    },
    [exitEditMode, notify, storeApi]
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

  const renderSeparator = useCallback(
    (item: WinBreadcrumbItem, _index: number, defaultButton: ReactNode) => (
      <BreadcrumbChevronMenu
        path={item.id}
        currentPath={currentPath}
        trigger={defaultButton}
        onNavigate={handleNavigate}
      />
    ),
    [currentPath, handleNavigate]
  );

  const renderOverflow = useCallback(
    (hiddenItems: readonly WinBreadcrumbItem[], defaultButton: ReactNode) => (
      <WinDropdownMenu>
        <WinDropdownMenuTrigger asChild>{defaultButton}</WinDropdownMenuTrigger>
        <WinDropdownMenuContent align="start" sideOffset={4} className="we:min-w-[168px]">
          {hiddenItems.map((hidden) => (
            <WinDropdownMenuItem
              key={hidden.id}
              icon={<FileIcon entry={{ kind: "directory", path: hidden.id }} size={16} />}
              onSelect={() => handleNavigate(hidden.id)}
            >
              {hidden.label}
            </WinDropdownMenuItem>
          ))}
        </WinDropdownMenuContent>
      </WinDropdownMenu>
    ),
    [handleNavigate]
  );

  if (isEditing) {
    return (
      <WinInput
        ref={inputRef}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
        aria-label="地址栏路径输入"
        trailingSlot={
          draft.length > 0 ? (
            <WinButton
              variant="subtle"
              size="icon-xs"
              tabIndex={-1}
              aria-label="清空路径"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setDraft("");
                inputRef.current?.focus();
              }}
              className="we:size-6 we:text-we-tertiary we:hover:text-we-primary"
            >
              <DismissRegular className="we:size-3.5" />
            </WinButton>
          ) : undefined
        }
        wrapperClassName={cn(
          "we:h-(--we-breadcrumb-height) we:min-w-0 we:flex-1 we:border-we-border-control we:ps-2.5 we:pe-1",
          className
        )}
      />
    );
  }

  return (
    <WinBreadcrumb
      aria-label="地址栏"
      items={breadcrumbItems}
      leading={<FileIcon entry={{ kind: "directory", path: currentPath }} size={16} />}
      onItemClick={handleBreadcrumbClick}
      onBackgroundClick={enterEditMode}
      renderSeparator={renderSeparator}
      renderOverflow={renderOverflow}
      className={className}
    />
  );
}
