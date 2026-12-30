import {
  type ActionContext,
  type FileItem,
  type SortColumn,
  type SortDirection,
  selectItem,
} from "@win-explorer/core";
import {
  LubanContextMenu,
  LubanContextMenuContent,
  LubanContextMenuItem,
  LubanContextMenuRadioGroup,
  LubanContextMenuRadioItem,
  LubanContextMenuSeparator,
  LubanContextMenuSub,
  LubanContextMenuSubContent,
  LubanContextMenuSubTrigger,
  LubanContextMenuTrigger,
  LubanIcon,
} from "@win-explorer/ui/luban";
import {
  type MouseEvent,
  type MutableRefObject,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  useExplorerAdapter,
  useExplorerCommand,
  useExplorerLayout,
  useFinderStore,
  useFinderStoreApi,
} from "../../context";
import { useExplorerError } from "../../errors/ExplorerErrorContext";
import type { LubanOpenWithOption, LubanViewMode } from "../../types";
import { isEditableTarget } from "../../utils/dom";
import { TagSubmenu } from "./TagSubmenu";

export interface ExplorerContextMenuProps {
  items: readonly FileItem[];
  children: ReactNode;
}

interface ExplorerContextMenuBodyProps {
  items: readonly FileItem[];
  contextPath: string | null;
  suppressCloseFocusRef: MutableRefObject<boolean>;
}

const EMPTY_CTX: ActionContext = {};

const VIEW_OPTIONS: ReadonlyArray<{ value: LubanViewMode; label: string }> = [
  { value: "large-icons", label: "大图标" },
  { value: "medium-icons", label: "中图标" },
  { value: "small-icons", label: "小图标" },
  { value: "list", label: "列表" },
  { value: "details", label: "详细信息" },
  { value: "columns", label: "分栏" },
];

function ExplorerContextMenuBody({
  items,
  contextPath,
  suppressCloseFocusRef,
}: ExplorerContextMenuBodyProps) {
  const storeApi = useFinderStoreApi();
  const reportError = useExplorerError();
  const { viewMode, setViewMode } = useExplorerLayout();
  const { openWith: openWithApi } = useExplorerAdapter();
  const selectedCount = useFinderStore((s) => s.selectedPaths.size);
  const sort = useFinderStore((s) => s.sort);

  const cachedContextItem = useFinderStore((s) =>
    contextPath ? selectItem(s, contextPath) : undefined
  );
  const contextItem = contextPath
    ? (items.find((i) => i.path === contextPath) ?? cachedContextItem)
    : undefined;
  const isItemMenu = Boolean(contextPath && contextItem);
  const itemCtx = useMemo<ActionContext>(
    () => (contextPath ? { targetPath: contextPath } : EMPTY_CTX),
    [contextPath]
  );

  const cut = useExplorerCommand("cut", itemCtx);
  const copy = useExplorerCommand("copy", itemCtx);
  const rename = useExplorerCommand("rename", itemCtx);
  const remove = useExplorerCommand("delete", itemCtx);
  const open = useExplorerCommand("open", itemCtx);
  const openWith = useExplorerCommand("openWith", itemCtx);
  const openProperties = useExplorerCommand("openProperties", itemCtx);
  const copyTo = useExplorerCommand("copyTo", itemCtx);
  const moveTo = useExplorerCommand("moveTo", itemCtx);
  const copyPath = useExplorerCommand("copyPath", itemCtx);
  const pasteHere = useExplorerCommand("paste");
  const pasteInto = useExplorerCommand("paste", itemCtx);
  const refresh = useExplorerCommand("refresh");
  const newFolder = useExplorerCommand("newFolder");
  const newFile = useExplorerCommand("newFile");
  const canPasteIntoFolder =
    contextItem?.kind === "directory" && selectedCount <= 1 && pasteInto.enabled;

  // “打开方式”动态选项（仅在接入 adapter.openWith 且右键普通文件时加载）
  const [openWithState, setOpenWithState] = useState<{
    status: "idle" | "loading" | "loaded" | "error";
    options: LubanOpenWithOption[];
  }>({ status: "idle", options: [] });

  useEffect(() => {
    if (!openWithApi || !contextItem || contextItem.kind !== "file" || selectedCount > 1) {
      setOpenWithState({ status: "idle", options: [] });
      return;
    }
    let cancelled = false;
    setOpenWithState({ status: "loading", options: [] });
    void openWithApi
      .listOptions(contextItem)
      .then((options) => {
        if (!cancelled) {
          setOpenWithState({ status: "loaded", options });
        }
      })
      .catch((error) => {
        if (cancelled) return;
        setOpenWithState({ status: "error", options: [] });
        reportError(error, {
          operation: "openWithList",
          locationId: storeApi.getState().currentLocationId,
          paths: [contextItem.path],
        });
      });
    return () => {
      cancelled = true;
    };
  }, [contextItem, openWithApi, reportError, selectedCount, storeApi]);

  const handleSortColumnChange = (column: string) => {
    storeApi.getState().setSort({
      column: column as SortColumn,
      direction: sort.direction,
    });
  };

  const handleSortDirectionChange = (direction: string) => {
    storeApi.getState().setSort({
      column: sort.column,
      direction: direction as SortDirection,
    });
  };

  if (isItemMenu && contextItem) {
    return (
      <>
        <div
          data-slot="context-menu-quick-bar"
          className="le:flex le:h-12 le:items-center le:justify-between le:border-0 le:border-b le:border-solid le:border-luban-divider le:px-3"
        >
          <LubanContextMenuItem
            aria-label="剪切"
            title="剪切 (Ctrl+X)"
            disabled={!cut.enabled}
            onSelect={() => cut.run()}
            className="le:size-8 le:shrink-0 le:justify-center le:rounded-luban-6 le:p-0 le:data-[disabled]:opacity-35"
          >
            <span className="le:flex le:items-center le:justify-center">
              <LubanIcon name="cut" size={20} />
            </span>
          </LubanContextMenuItem>
          <LubanContextMenuItem
            aria-label="复制"
            title="复制 (Ctrl+C)"
            disabled={!copy.enabled}
            onSelect={() => copy.run()}
            className="le:size-8 le:shrink-0 le:justify-center le:rounded-luban-6 le:p-0 le:data-[disabled]:opacity-35"
          >
            <span className="le:flex le:items-center le:justify-center">
              <LubanIcon name="copy" size={20} />
            </span>
          </LubanContextMenuItem>
          <LubanContextMenuItem
            aria-label={contextItem.kind === "directory" ? "粘贴到此文件夹" : "粘贴"}
            title="粘贴 (Ctrl+V)"
            disabled={contextItem.kind === "directory" ? !canPasteIntoFolder : !pasteHere.enabled}
            onSelect={() => (contextItem.kind === "directory" ? pasteInto.run() : pasteHere.run())}
            className="le:size-8 le:shrink-0 le:justify-center le:rounded-luban-6 le:p-0 le:data-[disabled]:opacity-35"
          >
            <span className="le:flex le:items-center le:justify-center">
              <LubanIcon name="paste" size={20} />
            </span>
          </LubanContextMenuItem>
          <LubanContextMenuItem
            aria-label="重命名"
            title="重命名 (F2)"
            disabled={!rename.enabled}
            onSelect={() => {
              suppressCloseFocusRef.current = true;
              rename.run();
            }}
            className="le:size-8 le:shrink-0 le:justify-center le:rounded-luban-6 le:p-0 le:data-[disabled]:opacity-35"
          >
            <span className="le:flex le:items-center le:justify-center">
              <LubanIcon name="rename" size={20} />
            </span>
          </LubanContextMenuItem>
          <LubanContextMenuItem
            aria-label="删除"
            title="删除 (Delete)"
            disabled={!remove.enabled}
            onSelect={() => remove.run()}
            className="le:size-8 le:shrink-0 le:justify-center le:rounded-luban-6 le:p-0 le:focus:bg-luban-danger-bg le:data-[highlighted]:bg-luban-danger-bg le:data-[disabled]:opacity-35"
          >
            <span className="le:flex le:items-center le:justify-center">
              <LubanIcon name="delete" size={20} />
            </span>
          </LubanContextMenuItem>
          <span aria-hidden="true" className="le:h-4 le:w-px le:shrink-0 le:bg-luban-divider" />
          <LubanContextMenuItem
            aria-label="属性"
            title="属性"
            disabled={!openProperties.enabled}
            onSelect={() => openProperties.run()}
            className="le:size-8 le:shrink-0 le:justify-center le:rounded-luban-6 le:p-0 le:data-[disabled]:opacity-35"
          >
            <span className="le:flex le:items-center le:justify-center">
              <LubanIcon name="tools" size={20} />
            </span>
          </LubanContextMenuItem>
        </div>

        <div className="le:flex le:flex-col le:gap-1 le:p-2">
          <LubanContextMenuItem
            icon={<LubanIcon name="open" size={16} />}
            disabled={!open.enabled}
            onSelect={() => open.run()}
          >
            打开
          </LubanContextMenuItem>

          {openWithApi && (
            <LubanContextMenuSub>
              <LubanContextMenuSubTrigger
                icon={<LubanIcon name="open-with" size={16} />}
                disabled={!openWith.enabled}
              >
                打开方式
              </LubanContextMenuSubTrigger>
              <LubanContextMenuSubContent>
                {openWithState.status === "loading" && (
                  <LubanContextMenuItem disabled>正在加载…</LubanContextMenuItem>
                )}
                {openWithState.status === "error" && (
                  <LubanContextMenuItem disabled>加载失败</LubanContextMenuItem>
                )}
                {openWithState.status === "loaded" && openWithState.options.length === 0 && (
                  <LubanContextMenuItem disabled>无可用应用</LubanContextMenuItem>
                )}
                {openWithState.status === "loaded" &&
                  openWithState.options.map((option) => (
                    <LubanContextMenuItem
                      key={option.id}
                      icon={option.icon ?? <LubanIcon name="open" size={16} />}
                      onSelect={() =>
                        void openWith.run({
                          targetPath: contextItem.path,
                          optionId: option.id,
                        })
                      }
                    >
                      {option.label}
                    </LubanContextMenuItem>
                  ))}
              </LubanContextMenuSubContent>
            </LubanContextMenuSub>
          )}

          <LubanContextMenuSeparator className="le:mx-2 le:my-1" />

          <LubanContextMenuSub>
            <LubanContextMenuSubTrigger
              icon={<LubanIcon name="file-move" size={16} />}
              disabled={!copyTo.enabled && !moveTo.enabled}
            >
              复制到/移动到...
            </LubanContextMenuSubTrigger>
            <LubanContextMenuSubContent compact>
              <LubanContextMenuItem
                icon={<LubanIcon name="copy" size={16} />}
                disabled={!copyTo.enabled}
                onSelect={() => void copyTo.run()}
                className="le:h-7 le:rounded-luban-6"
              >
                复制到...
              </LubanContextMenuItem>
              <LubanContextMenuItem
                icon={<LubanIcon name="file-move" size={16} />}
                disabled={!moveTo.enabled}
                onSelect={() => void moveTo.run()}
                className="le:h-7 le:rounded-luban-6"
              >
                移动到...
              </LubanContextMenuItem>
            </LubanContextMenuSubContent>
          </LubanContextMenuSub>

          <LubanContextMenuItem
            icon={<LubanIcon name="link" size={16} />}
            disabled={!copyPath.enabled}
            onSelect={() => copyPath.run()}
          >
            复制文件地址
          </LubanContextMenuItem>
          {contextItem && (
            <TagSubmenu
              target={contextItem}
              items={items}
              onManage={() => {
                suppressCloseFocusRef.current = true;
              }}
            />
          )}
        </div>
      </>
    );
  }

  return (
    <>
      <LubanContextMenuItem
        icon={<LubanIcon name="paste" size={16} />}
        shortcut="Ctrl+V"
        disabled={!pasteHere.enabled}
        onSelect={() => pasteHere.run()}
      >
        粘贴
      </LubanContextMenuItem>
      <LubanContextMenuItem
        icon={<LubanIcon name="nav-refresh" size={16} />}
        disabled={!refresh.enabled}
        onSelect={() => void refresh.run()}
      >
        刷新
      </LubanContextMenuItem>
      <LubanContextMenuSeparator />
      <LubanContextMenuSub>
        <LubanContextMenuSubTrigger icon={<LubanIcon name="menu-layout" size={16} />}>
          布局
        </LubanContextMenuSubTrigger>
        <LubanContextMenuSubContent>
          <LubanContextMenuRadioGroup
            value={viewMode}
            onValueChange={(value) => setViewMode(value as LubanViewMode)}
          >
            {VIEW_OPTIONS.map((option) => (
              <LubanContextMenuRadioItem key={option.value} value={option.value}>
                {option.label}
              </LubanContextMenuRadioItem>
            ))}
          </LubanContextMenuRadioGroup>
        </LubanContextMenuSubContent>
      </LubanContextMenuSub>

      <LubanContextMenuSub>
        <LubanContextMenuSubTrigger icon={<LubanIcon name="menu-sort" size={16} />}>
          排序方式
        </LubanContextMenuSubTrigger>
        <LubanContextMenuSubContent>
          <LubanContextMenuRadioGroup value={sort.column} onValueChange={handleSortColumnChange}>
            <LubanContextMenuRadioItem value="name">名称</LubanContextMenuRadioItem>
            <LubanContextMenuRadioItem value="modifiedAt">修改日期</LubanContextMenuRadioItem>
            <LubanContextMenuRadioItem value="kind">类型</LubanContextMenuRadioItem>
            <LubanContextMenuRadioItem value="size">大小</LubanContextMenuRadioItem>
          </LubanContextMenuRadioGroup>
          <LubanContextMenuSeparator />
          <LubanContextMenuRadioGroup
            value={sort.direction}
            onValueChange={handleSortDirectionChange}
          >
            <LubanContextMenuRadioItem value="ascending">递增</LubanContextMenuRadioItem>
            <LubanContextMenuRadioItem value="descending">递减</LubanContextMenuRadioItem>
          </LubanContextMenuRadioGroup>
        </LubanContextMenuSubContent>
      </LubanContextMenuSub>

      <LubanContextMenuSeparator />
      <LubanContextMenuSub>
        <LubanContextMenuSubTrigger
          icon={<LubanIcon name="folder-new" size={16} />}
          disabled={!newFolder.enabled && !newFile.enabled}
        >
          新建
        </LubanContextMenuSubTrigger>
        <LubanContextMenuSubContent>
          <LubanContextMenuItem
            icon={<LubanIcon name="folder-new" size={16} />}
            disabled={!newFolder.enabled}
            onSelect={() => {
              suppressCloseFocusRef.current = true;
              newFolder.run();
            }}
          >
            新建文件夹
          </LubanContextMenuItem>
          <LubanContextMenuItem
            icon={<LubanIcon name="file-new" size={16} />}
            disabled={!newFile.enabled}
            onSelect={() => {
              suppressCloseFocusRef.current = true;
              newFile.run();
            }}
          >
            新建文本文档
          </LubanContextMenuItem>
        </LubanContextMenuSubContent>
      </LubanContextMenuSub>
    </>
  );
}

/**
 * LUBAN 风格右键菜单：区分条目菜单与空白处菜单，支持防溢出与原地编辑输入框放行原生右键。
 */
export function ExplorerContextMenu({ items, children }: ExplorerContextMenuProps) {
  const storeApi = useFinderStoreApi();
  const [contextPath, setContextPath] = useState<string | null>(null);
  const suppressCloseFocusRef = useRef(false);

  const handleContextMenuCapture = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement | null;
      if (isEditableTarget(target)) {
        event.stopPropagation();
        return;
      }

      const itemEl = target?.closest<HTMLElement>("[data-path]");
      const path = itemEl?.dataset.path ?? null;
      setContextPath(path);

      if (path) {
        const state = storeApi.getState();
        if (!state.selectedPaths.has(path)) {
          state.selectSingle(path);
        }
      }
    },
    [storeApi]
  );

  const cachedContextItem = useFinderStore((s) =>
    contextPath ? selectItem(s, contextPath) : undefined
  );
  const isItemMenu = Boolean(
    contextPath && (items.some((i) => i.path === contextPath) || cachedContextItem)
  );

  return (
    <LubanContextMenu>
      <LubanContextMenuTrigger asChild>
        <div
          data-slot="explorer-context-area"
          onContextMenuCapture={handleContextMenuCapture}
          className="le:flex le:min-h-0 le:min-w-0 le:flex-1 le:flex-col"
        >
          {children}
        </div>
      </LubanContextMenuTrigger>

      <LubanContextMenuContent
        padded={!isItemMenu}
        className={isItemMenu ? "le:w-[296px]" : undefined}
        onCloseAutoFocus={(event) => {
          if (suppressCloseFocusRef.current) {
            suppressCloseFocusRef.current = false;
            event.preventDefault();
          }
        }}
      >
        <ExplorerContextMenuBody
          items={items}
          contextPath={contextPath}
          suppressCloseFocusRef={suppressCloseFocusRef}
        />
      </LubanContextMenuContent>
    </LubanContextMenu>
  );
}
