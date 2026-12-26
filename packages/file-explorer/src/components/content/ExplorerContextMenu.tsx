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
  TextBulletListLtrRegular,
} from "@fluentui/react-icons";
import type { ActionContext, FileItem, SortColumn, SortDirection } from "@win-explorer/core";
import {
  WinContextMenu,
  WinContextMenuContent,
  WinContextMenuItem,
  WinContextMenuQuickAction,
  WinContextMenuQuickActions,
  WinContextMenuRadioGroup,
  WinContextMenuRadioItem,
  WinContextMenuSeparator,
  WinContextMenuSub,
  WinContextMenuSubContent,
  WinContextMenuSubTrigger,
  WinContextMenuTrigger,
} from "@win-explorer/ui";
import {
  type MouseEvent,
  type MutableRefObject,
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  type ExplorerViewMode,
  useExplorerCommand,
  useFinderStore,
  useFinderStoreApi,
  useFinderViewMode,
} from "../../context";
import { isEditableTarget } from "../../utils/dom";

export interface ExplorerContextMenuProps {
  /** 当前目录可见条目（用于判断右键命中的是哪个条目） */
  items: readonly FileItem[];
  /** 被右键菜单包裹的内容区 */
  children: ReactNode;
}

interface ExplorerContextMenuBodyProps {
  items: readonly FileItem[];
  contextPath: string | null;
  suppressCloseFocusRef: MutableRefObject<boolean>;
}

const EMPTY_CTX: ActionContext = {};

/**
 * 右键菜单内部内容：仅在菜单打开、Radix Portal 挂载时才订阅 store 状态与计算操作权限，
 * 平时浏览和框选期间零订阅、零重渲染。
 */
function ExplorerContextMenuBody({
  items,
  contextPath,
  suppressCloseFocusRef,
}: ExplorerContextMenuBodyProps) {
  const storeApi = useFinderStoreApi();
  const [viewMode, setViewMode] = useFinderViewMode();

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
        <WinContextMenuQuickActions>
          <WinContextMenuQuickAction
            icon={<CutRegular />}
            label="剪切"
            disabled={!cut.enabled}
            onSelect={() => cut.run()}
          />
          <WinContextMenuQuickAction
            icon={<CopyRegular />}
            label="复制"
            disabled={!copy.enabled}
            onSelect={() => copy.run()}
          />
          <WinContextMenuQuickAction
            icon={<RenameRegular />}
            label="重命名"
            disabled={!rename.enabled}
            onSelect={() => {
              suppressCloseFocusRef.current = true;
              rename.run();
            }}
          />
          <WinContextMenuQuickAction
            icon={<DeleteRegular />}
            label="删除"
            disabled={!remove.enabled}
            onSelect={() => remove.run()}
          />
        </WinContextMenuQuickActions>

        <WinContextMenuSeparator />

        <WinContextMenuItem
          icon={<FolderOpenRegular />}
          shortcut="Enter"
          disabled={!open.enabled}
          onSelect={() => open.run()}
        >
          打开
        </WinContextMenuItem>

        {contextItem.kind === "directory" && selectedCount <= 1 && (
          <WinContextMenuItem
            icon={<ClipboardPasteRegular />}
            shortcut="Ctrl+V"
            disabled={!canPasteIntoFolder}
            onSelect={() => pasteInto.run()}
          >
            粘贴到此文件夹
          </WinContextMenuItem>
        )}

        <WinContextMenuItem
          icon={<LinkRegular />}
          disabled={!copyPath.enabled}
          onSelect={() => copyPath.run()}
        >
          复制文件地址
        </WinContextMenuItem>
      </>
    );
  }

  return (
    <>
      <WinContextMenuQuickActions>
        <WinContextMenuQuickAction
          icon={<ClipboardPasteRegular />}
          label="粘贴"
          disabled={!pasteHere.enabled}
          onSelect={() => pasteHere.run()}
        />
      </WinContextMenuQuickActions>

      <WinContextMenuSeparator />

      <WinContextMenuSub>
        <WinContextMenuSubTrigger icon={<TextBulletListLtrRegular />}>
          查看
        </WinContextMenuSubTrigger>
        <WinContextMenuSubContent>
          <WinContextMenuRadioGroup
            value={viewMode}
            onValueChange={(value) => setViewMode(value as ExplorerViewMode)}
          >
            <WinContextMenuRadioItem value="large-icons" icon={<GridRegular />}>
              大图标
            </WinContextMenuRadioItem>
            <WinContextMenuRadioItem value="details" icon={<TextBulletListLtrRegular />}>
              详细信息
            </WinContextMenuRadioItem>
          </WinContextMenuRadioGroup>
        </WinContextMenuSubContent>
      </WinContextMenuSub>

      <WinContextMenuSub>
        <WinContextMenuSubTrigger icon={<ArrowSortRegular />}>排序方式</WinContextMenuSubTrigger>
        <WinContextMenuSubContent>
          <WinContextMenuRadioGroup value={sort.column} onValueChange={handleSortColumnChange}>
            <WinContextMenuRadioItem value="name">名称</WinContextMenuRadioItem>
            <WinContextMenuRadioItem value="modifiedAt">修改日期</WinContextMenuRadioItem>
            <WinContextMenuRadioItem value="kind">类型</WinContextMenuRadioItem>
            <WinContextMenuRadioItem value="size">大小</WinContextMenuRadioItem>
          </WinContextMenuRadioGroup>
          <WinContextMenuSeparator />
          <WinContextMenuRadioGroup
            value={sort.direction}
            onValueChange={handleSortDirectionChange}
          >
            <WinContextMenuRadioItem value="ascending">递增</WinContextMenuRadioItem>
            <WinContextMenuRadioItem value="descending">递减</WinContextMenuRadioItem>
          </WinContextMenuRadioGroup>
        </WinContextMenuSubContent>
      </WinContextMenuSub>

      <WinContextMenuItem
        icon={<ArrowClockwiseRegular />}
        disabled={!refresh.enabled}
        onSelect={() => refresh.run()}
      >
        刷新
      </WinContextMenuItem>

      <WinContextMenuSeparator />

      <WinContextMenuSub>
        <WinContextMenuSubTrigger
          icon={<FolderAddRegular />}
          disabled={!newFolder.enabled && !newFile.enabled}
        >
          新建
        </WinContextMenuSubTrigger>
        <WinContextMenuSubContent>
          <WinContextMenuItem
            icon={<FolderAddRegular />}
            disabled={!newFolder.enabled}
            onSelect={() => {
              suppressCloseFocusRef.current = true;
              newFolder.run();
            }}
          >
            文件夹
          </WinContextMenuItem>
          <WinContextMenuItem
            icon={<DocumentRegular />}
            disabled={!newFile.enabled}
            onSelect={() => {
              suppressCloseFocusRef.current = true;
              newFile.run();
            }}
          >
            文本文档
          </WinContextMenuItem>
        </WinContextMenuSubContent>
      </WinContextMenuSub>
    </>
  );
}

/**
 * Windows 11 风格文件列表右键菜单：
 * - 右键未选中条目时先自动单选该条目，右键已多选中的某项时保持当前多选不变；
 * - 条目右键：顶部快捷操作条（剪切/复制/重命名/删除）+ 打开、粘贴到文件夹、复制文件地址；
 * - 空白处右键：顶部粘贴 + 查看子菜单、排序方式子菜单、刷新、新建子菜单。
 */
export function ExplorerContextMenu({ items, children }: ExplorerContextMenuProps) {
  const storeApi = useFinderStoreApi();

  // 记录本次右键命中的条目路径；null 表示右键落在空白区域
  const [contextPath, setContextPath] = useState<string | null>(null);
  const suppressCloseFocusRef = useRef(false);

  const handleContextMenuCapture = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement | null;
      // 在重命名输入框等可编辑控件内点右键时，阻止触发文件右键菜单，保留浏览器原生文本菜单
      if (isEditableTarget(target)) {
        event.stopPropagation();
        return;
      }

      const itemEl = target?.closest<HTMLElement>("[data-path]");
      const path = itemEl?.dataset.path ?? null;

      setContextPath(path);

      if (path) {
        const state = storeApi.getState();
        // 对齐 Windows 11：右键未选中条目时先单选它；右键已多选中的条目时保持选区不变
        if (!state.selectedPaths.has(path)) {
          state.selectSingle(path);
        }
      }
    },
    [storeApi]
  );

  return (
    <WinContextMenu>
      <WinContextMenuTrigger asChild>
        <div
          data-slot="explorer-context-area"
          onContextMenuCapture={handleContextMenuCapture}
          className="we:flex we:min-h-0 we:min-w-0 we:flex-1 we:flex-col"
        >
          {children}
        </div>
      </WinContextMenuTrigger>

      <WinContextMenuContent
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
      </WinContextMenuContent>
    </WinContextMenu>
  );
}
