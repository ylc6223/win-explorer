import {
  ArrowClockwiseRegular,
  ArrowSortRegular,
  ClipboardPasteRegular,
  CopyRegular,
  CutRegular,
  DeleteRegular,
  DocumentRegular,
  FolderAddRegular,
  FolderOpenRegular,
  GridRegular,
  LinkRegular,
  RenameRegular,
} from "@fluentui/react-icons";
import type { ActionContext, FileItem, SortColumn, SortDirection } from "@win-explorer/core";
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
} from "@win-explorer/ui/luban";
import {
  type MouseEvent,
  type MutableRefObject,
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import { useExplorerCommand, useFinderStore, useFinderStoreApi, useLubanView } from "../../context";
import type { LubanViewMode } from "../../types";
import { isEditableTarget } from "../../utils/dom";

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

const VIEW_OPTIONS: ReadonlyArray<{ value: Exclude<LubanViewMode, "columns">; label: string }> = [
  { value: "large-icons", label: "大图标" },
  { value: "medium-icons", label: "中图标" },
  { value: "small-icons", label: "小图标" },
  { value: "list", label: "列表" },
  { value: "details", label: "详细信息" },
];

function ExplorerContextMenuBody({
  items,
  contextPath,
  suppressCloseFocusRef,
}: ExplorerContextMenuBodyProps) {
  const storeApi = useFinderStoreApi();
  const { viewMode, setViewMode, activeTagId, refreshActiveTag } = useLubanView();
  const selectedCount = useFinderStore((s) => s.selectedPaths.size);
  const sort = useFinderStore((s) => s.sort);

  const contextItem = contextPath ? items.find((i) => i.path === contextPath) : undefined;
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
  const copyPath = useExplorerCommand("copyPath", itemCtx);
  const pasteHere = useExplorerCommand("paste");
  const pasteInto = useExplorerCommand("paste", itemCtx);
  const refresh = useExplorerCommand("refresh");
  const newFolder = useExplorerCommand("newFolder");
  const newFile = useExplorerCommand("newFile");
  const canPasteIntoFolder =
    contextItem?.kind === "directory" && selectedCount <= 1 && pasteInto.enabled;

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
        <LubanContextMenuItem
          icon={<FolderOpenRegular className="le:size-4" />}
          shortcut="Enter"
          disabled={!open.enabled}
          onSelect={() => open.run()}
        >
          打开
        </LubanContextMenuItem>
        <LubanContextMenuSeparator />
        <LubanContextMenuItem
          icon={<CutRegular className="le:size-4" />}
          shortcut="Ctrl+X"
          disabled={!cut.enabled}
          onSelect={() => cut.run()}
        >
          剪切
        </LubanContextMenuItem>
        <LubanContextMenuItem
          icon={<CopyRegular className="le:size-4" />}
          shortcut="Ctrl+C"
          disabled={!copy.enabled}
          onSelect={() => copy.run()}
        >
          复制
        </LubanContextMenuItem>
        {contextItem.kind === "directory" && selectedCount <= 1 && (
          <LubanContextMenuItem
            icon={<ClipboardPasteRegular className="le:size-4" />}
            shortcut="Ctrl+V"
            disabled={!canPasteIntoFolder}
            onSelect={() => pasteInto.run()}
          >
            粘贴到此文件夹
          </LubanContextMenuItem>
        )}
        <LubanContextMenuItem
          icon={<RenameRegular className="le:size-4" />}
          shortcut="F2"
          disabled={!rename.enabled}
          onSelect={() => {
            suppressCloseFocusRef.current = true;
            rename.run();
          }}
        >
          重命名
        </LubanContextMenuItem>
        <LubanContextMenuItem
          icon={<LinkRegular className="le:size-4" />}
          disabled={!copyPath.enabled}
          onSelect={() => copyPath.run()}
        >
          复制文件地址
        </LubanContextMenuItem>
        <LubanContextMenuSeparator />
        <LubanContextMenuItem
          icon={<DeleteRegular className="le:size-4" />}
          shortcut="Delete"
          className="le:text-luban-danger le:focus:bg-luban-danger-bg le:data-[highlighted]:bg-luban-danger-bg"
          disabled={!remove.enabled}
          onSelect={() => remove.run()}
        >
          删除
        </LubanContextMenuItem>
      </>
    );
  }

  return (
    <>
      <LubanContextMenuItem
        icon={<ClipboardPasteRegular className="le:size-4" />}
        shortcut="Ctrl+V"
        disabled={!pasteHere.enabled}
        onSelect={() => pasteHere.run()}
      >
        粘贴
      </LubanContextMenuItem>
      <LubanContextMenuItem
        icon={<ArrowClockwiseRegular className="le:size-4" />}
        disabled={!refresh.enabled}
        onSelect={() => {
          if (activeTagId) {
            refreshActiveTag();
            return;
          }
          refresh.run();
        }}
      >
        刷新
      </LubanContextMenuItem>
      <LubanContextMenuSeparator />
      <LubanContextMenuSub>
        <LubanContextMenuSubTrigger icon={<GridRegular className="le:size-4" />}>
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
        <LubanContextMenuSubTrigger icon={<ArrowSortRegular className="le:size-4" />}>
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
          icon={<FolderAddRegular className="le:size-4" />}
          disabled={!newFolder.enabled && !newFile.enabled}
        >
          新建
        </LubanContextMenuSubTrigger>
        <LubanContextMenuSubContent>
          <LubanContextMenuItem
            icon={<FolderAddRegular className="le:size-4" />}
            disabled={!newFolder.enabled}
            onSelect={() => {
              suppressCloseFocusRef.current = true;
              newFolder.run();
            }}
          >
            新建文件夹
          </LubanContextMenuItem>
          <LubanContextMenuItem
            icon={<DocumentRegular className="le:size-4" />}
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
