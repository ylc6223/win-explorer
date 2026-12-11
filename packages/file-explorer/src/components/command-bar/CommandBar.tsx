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
import { useRef } from "react";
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

/**
 * 顶部命令栏：
 * 新建 | 剪切/复制/粘贴/重命名/删除 | 排序/查看 | 更多。
 */
export function CommandBar() {
  const storeApi = useFinderStoreApi();
  const [viewMode, setViewMode] = useFinderViewMode();
  const operations = useExplorerOperations();
  const suppressNewMenuCloseFocusRef = useRef(false);

  const state = useFinderStore((s) => s);
  const sort = state.sort;

  const canNewFolder = finderActions.newFolder.isEnabled(state, DEFAULT_CONFIG, {});
  const canNewFile = finderActions.newFile.isEnabled(state, DEFAULT_CONFIG, {});
  const canCreateAny = canNewFolder || canNewFile;

  const canCut = finderActions.cut.isEnabled(state, DEFAULT_CONFIG, {});
  const canCopy = finderActions.copy.isEnabled(state, DEFAULT_CONFIG, {});
  const canPaste = finderActions.paste.isEnabled(state, DEFAULT_CONFIG, {});
  const canRename = finderActions.rename.isEnabled(state, DEFAULT_CONFIG, {});
  const canDelete = finderActions.delete.isEnabled(state, DEFAULT_CONFIG, {});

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
          <WinDropdownMenuRadioGroup value={sort.column} onValueChange={handleSortColumnChange}>
            <WinDropdownMenuRadioItem value="name">名称</WinDropdownMenuRadioItem>
            <WinDropdownMenuRadioItem value="modifiedAt">修改日期</WinDropdownMenuRadioItem>
            <WinDropdownMenuRadioItem value="kind">类型</WinDropdownMenuRadioItem>
            <WinDropdownMenuRadioItem value="size">大小</WinDropdownMenuRadioItem>
          </WinDropdownMenuRadioGroup>
          <WinDropdownMenuSeparator />
          <WinDropdownMenuRadioGroup
            value={sort.direction}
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
}
