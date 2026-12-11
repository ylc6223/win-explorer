import {
  AddCircleRegular,
  ArrowSortRegular,
  ChevronDownRegular,
  ClipboardPasteRegular,
  CopyRegular,
  CutRegular,
  DeleteRegular,
  DocumentRegular,
  FolderAddRegular,
  GridRegular,
  MoreHorizontalRegular,
  RenameRegular,
  TextBulletListLtrRegular,
} from "@fluentui/react-icons";
import {
  DEFAULT_CONFIG,
  type SortColumn,
  type SortDirection,
  finderActions,
} from "@win-explorer/core";
import {
  WinButton,
  WinDivider,
  WinDropdownMenu,
  WinDropdownMenuContent,
  WinDropdownMenuItem,
  WinDropdownMenuRadioGroup,
  WinDropdownMenuRadioItem,
  WinDropdownMenuSeparator,
  WinDropdownMenuTrigger,
} from "@win-explorer/ui";
import { memo, useRef } from "react";
import {
  type ExplorerViewMode,
  useFinderStore,
  useFinderStoreApi,
  useFinderViewMode,
} from "../../context";
import { useExplorerOperations } from "../../context/ExplorerOperationsContext";

const labelButton = "we:h-8 we:w-(--we-explorer-command-label-width)";
const iconButton = "we:h-8 we:w-(--we-explorer-command-icon-width)";
const commandDivider =
  "we:mx-0 we:data-[orientation=vertical]:h-(--we-explorer-command-divider-height) we:data-[orientation=vertical]:w-(--we-explorer-command-divider-width)";

const EMPTY_ACTION_CTX = {};

/**
 * 选区操作按钮组（剪切/复制/粘贴/重命名/删除）：
 * 独立订阅自身禁用态，避免选区在 0 与非 0 间切换时牵动新建、排序、查看三个下拉菜单重渲染。
 */
const CommandSelectionActions = memo(function CommandSelectionActions() {
  const operations = useExplorerOperations();
  const canCut = useFinderStore((s) =>
    finderActions.cut.isEnabled(s, DEFAULT_CONFIG, EMPTY_ACTION_CTX)
  );
  const canCopy = useFinderStore((s) =>
    finderActions.copy.isEnabled(s, DEFAULT_CONFIG, EMPTY_ACTION_CTX)
  );
  const canPaste = useFinderStore((s) =>
    finderActions.paste.isEnabled(s, DEFAULT_CONFIG, EMPTY_ACTION_CTX)
  );
  const canRename = useFinderStore((s) =>
    finderActions.rename.isEnabled(s, DEFAULT_CONFIG, EMPTY_ACTION_CTX)
  );
  const canDelete = useFinderStore((s) =>
    finderActions.delete.isEnabled(s, DEFAULT_CONFIG, EMPTY_ACTION_CTX)
  );

  return (
    <>
      <WinButton
        size="icon"
        title="剪切 (Ctrl+X)"
        aria-label="剪切"
        className={iconButton}
        disabled={!canCut}
        onClick={() => operations.cutItems()}
      >
        <CutRegular className="we:size-4" />
      </WinButton>
      <WinButton
        size="icon"
        title="复制 (Ctrl+C)"
        aria-label="复制"
        className={iconButton}
        disabled={!canCopy}
        onClick={() => operations.copyItems()}
      >
        <CopyRegular className="we:size-4" />
      </WinButton>
      <WinButton
        size="icon"
        title="粘贴 (Ctrl+V)"
        aria-label="粘贴"
        className={iconButton}
        disabled={!canPaste}
        onClick={() => {
          void operations.pasteItems();
        }}
      >
        <ClipboardPasteRegular className="we:size-4" />
      </WinButton>
      <WinButton
        size="icon"
        title="重命名 (F2)"
        aria-label="重命名"
        className={iconButton}
        disabled={!canRename}
        onClick={() => operations.startRename()}
      >
        <RenameRegular className="we:size-4" />
      </WinButton>
      <WinButton
        size="icon"
        title="删除 (Delete)"
        aria-label="删除"
        className={iconButton}
        disabled={!canDelete}
        onClick={() => {
          void operations.requestDelete();
        }}
      >
        <DeleteRegular className="we:size-4" />
      </WinButton>
    </>
  );
});

/**
 * 顶部命令栏：
 * 新建 | 剪切/复制/粘贴/重命名/删除 | 排序/查看 | 更多。
 */
export const CommandBar = memo(function CommandBar() {
  const storeApi = useFinderStoreApi();
  const [viewMode, setViewMode] = useFinderViewMode();
  const operations = useExplorerOperations();
  const suppressNewMenuCloseFocusRef = useRef(false);

  const sortColumn = useFinderStore((s) => s.sort.column);
  const sortDirection = useFinderStore((s) => s.sort.direction);

  const canNewFolder = useFinderStore((s) =>
    finderActions.newFolder.isEnabled(s, DEFAULT_CONFIG, EMPTY_ACTION_CTX)
  );
  const canNewFile = useFinderStore((s) =>
    finderActions.newFile.isEnabled(s, DEFAULT_CONFIG, EMPTY_ACTION_CTX)
  );
  const canCreateAny = canNewFolder || canNewFile;

  const handleSortColumnChange = (column: string) => {
    storeApi.getState().setSort({
      column: column as SortColumn,
      direction: storeApi.getState().sort.direction,
    });
  };

  const handleSortDirectionChange = (direction: string) => {
    storeApi.getState().setSort({
      column: storeApi.getState().sort.column,
      direction: direction as SortDirection,
    });
  };

  return (
    <div
      data-slot="command-bar"
      className="we:flex we:h-(--we-explorer-command-height) we:items-center we:gap-(--we-explorer-command-button-gap) we:bg-(--we-explorer-command-bg) we:px-(--we-explorer-command-inset)"
    >
      <WinDropdownMenu>
        <WinDropdownMenuTrigger asChild>
          <WinButton size="md" title="新建" className={labelButton} disabled={!canCreateAny}>
            <AddCircleRegular className="we:size-4 we:text-we-accent" />
            <span>新建</span>
            <ChevronDownRegular className="we:size-3 we:text-we-secondary" />
          </WinButton>
        </WinDropdownMenuTrigger>
        <WinDropdownMenuContent
          onCloseAutoFocus={(event) => {
            if (suppressNewMenuCloseFocusRef.current) {
              suppressNewMenuCloseFocusRef.current = false;
              event.preventDefault();
            }
          }}
        >
          <WinDropdownMenuItem
            icon={<FolderAddRegular />}
            disabled={!canNewFolder}
            onSelect={() => {
              suppressNewMenuCloseFocusRef.current = true;
              void operations.createFolder();
            }}
          >
            文件夹
          </WinDropdownMenuItem>
          <WinDropdownMenuItem
            icon={<DocumentRegular />}
            disabled={!canNewFile}
            onSelect={() => {
              suppressNewMenuCloseFocusRef.current = true;
              void operations.createTextFile();
            }}
          >
            文本文档
          </WinDropdownMenuItem>
        </WinDropdownMenuContent>
      </WinDropdownMenu>

      <CommandSelectionActions />

      <WinDivider orientation="vertical" className={commandDivider} />

      <WinDropdownMenu>
        <WinDropdownMenuTrigger asChild>
          <WinButton size="md" title="排序" className={labelButton}>
            <ArrowSortRegular className="we:size-4" />
            <span>排序</span>
            <ChevronDownRegular className="we:size-3 we:text-we-secondary" />
          </WinButton>
        </WinDropdownMenuTrigger>
        <WinDropdownMenuContent>
          <WinDropdownMenuRadioGroup value={sortColumn} onValueChange={handleSortColumnChange}>
            <WinDropdownMenuRadioItem value="name">名称</WinDropdownMenuRadioItem>
            <WinDropdownMenuRadioItem value="modifiedAt">修改日期</WinDropdownMenuRadioItem>
            <WinDropdownMenuRadioItem value="kind">类型</WinDropdownMenuRadioItem>
            <WinDropdownMenuRadioItem value="size">大小</WinDropdownMenuRadioItem>
          </WinDropdownMenuRadioGroup>
          <WinDropdownMenuSeparator />
          <WinDropdownMenuRadioGroup
            value={sortDirection}
            onValueChange={handleSortDirectionChange}
          >
            <WinDropdownMenuRadioItem value="ascending">递增</WinDropdownMenuRadioItem>
            <WinDropdownMenuRadioItem value="descending">递减</WinDropdownMenuRadioItem>
          </WinDropdownMenuRadioGroup>
        </WinDropdownMenuContent>
      </WinDropdownMenu>

      <WinDropdownMenu>
        <WinDropdownMenuTrigger asChild>
          <WinButton size="md" title="查看" className={labelButton}>
            {viewMode === "large-icons" ? (
              <GridRegular className="we:size-4" />
            ) : (
              <TextBulletListLtrRegular className="we:size-4" />
            )}
            <span>查看</span>
            <ChevronDownRegular className="we:size-3 we:text-we-secondary" />
          </WinButton>
        </WinDropdownMenuTrigger>
        <WinDropdownMenuContent>
          <WinDropdownMenuRadioGroup
            value={viewMode}
            onValueChange={(value) => setViewMode(value as ExplorerViewMode)}
          >
            <WinDropdownMenuRadioItem value="large-icons" icon={<GridRegular />}>
              大图标
            </WinDropdownMenuRadioItem>
            <WinDropdownMenuRadioItem value="details" icon={<TextBulletListLtrRegular />}>
              详细信息
            </WinDropdownMenuRadioItem>
          </WinDropdownMenuRadioGroup>
        </WinDropdownMenuContent>
      </WinDropdownMenu>

      <WinDivider orientation="vertical" className={commandDivider} />

      <WinButton
        size="icon"
        title="查看更多"
        aria-label="查看更多"
        className="we:h-8 we:w-(--we-explorer-command-overflow-width)"
        disabled
      >
        <MoreHorizontalRegular className="we:size-4" />
      </WinButton>
    </div>
  );
});
