import {
  ArrowClockwiseRegular,
  ArrowSortRegular,
  ChevronDownRegular,
  ClipboardPasteRegular,
  CopyRegular,
  CutRegular,
  DeleteRegular,
  DocumentRegular,
  FolderAddRegular,
  GridRegular,
  LayoutRowTwoSplitBottomRegular,
  ListRegular,
  MoreHorizontalRegular,
  PanelLeftContractRegular,
  PanelLeftExpandRegular,
  PanelRightContractRegular,
  PanelRightExpandRegular,
  RenameRegular,
  SelectAllOnRegular,
  TextBulletListLtrRegular,
} from "@fluentui/react-icons";
import { type SortColumn, type SortDirection, selectSelectedItems } from "@win-explorer/core";
import {
  LubanButton,
  LubanDropdownMenu,
  LubanDropdownMenuCheckboxItem,
  LubanDropdownMenuContent,
  LubanDropdownMenuItem,
  LubanDropdownMenuRadioGroup,
  LubanDropdownMenuRadioItem,
  LubanDropdownMenuSeparator,
  LubanDropdownMenuTrigger,
  LubanSplitButton,
} from "@win-explorer/ui/luban";
import { memo, useCallback, useRef } from "react";
import { useExplorerCommand, useFinderStore, useFinderStoreApi, useLubanView } from "../../context";
import type { LubanPrimaryAction, LubanViewMode } from "../../types";

export interface CommandBarProps {
  /** 命令栏主业务按钮扩展位（不传时不渲染、不占位） */
  primaryAction?: LubanPrimaryAction;
}

const VIEW_MODE_OPTIONS: ReadonlyArray<{
  value: Exclude<LubanViewMode, "columns">;
  label: string;
}> = [
  { value: "large-icons", label: "大图标" },
  { value: "medium-icons", label: "中图标" },
  { value: "small-icons", label: "小图标" },
  { value: "list", label: "列表" },
  { value: "details", label: "详细信息" },
];

function renderViewIcon(mode: LubanViewMode) {
  switch (mode) {
    case "large-icons":
    case "medium-icons":
    case "small-icons":
      return <GridRegular className="le:size-4" />;
    case "list":
      return <ListRegular className="le:size-4" />;
    case "details":
      return <TextBulletListLtrRegular className="le:size-4" />;
    case "columns":
      return <LayoutRowTwoSplitBottomRegular className="le:size-4" />;
  }
}

/**
 * 编辑按钮组（剪切/复制/粘贴/重命名/删除）：独立订阅自身禁用态，避免选区变化牵动其余菜单。
 */
const CommandSelectionActions = memo(function CommandSelectionActions() {
  const cut = useExplorerCommand("cut");
  const copy = useExplorerCommand("copy");
  const paste = useExplorerCommand("paste");
  const rename = useExplorerCommand("rename");
  const remove = useExplorerCommand("delete");

  return (
    <div className="le:flex le:shrink-0 le:items-center le:gap-1">
      <LubanButton
        variant="ghost"
        size="icon"
        title="剪切 (Ctrl+X)"
        aria-label="剪切"
        disabled={!cut.enabled}
        onClick={() => cut.run()}
      >
        <CutRegular className="le:size-4" />
      </LubanButton>
      <LubanButton
        variant="ghost"
        size="icon"
        title="复制 (Ctrl+C)"
        aria-label="复制"
        disabled={!copy.enabled}
        onClick={() => copy.run()}
      >
        <CopyRegular className="le:size-4" />
      </LubanButton>
      <LubanButton
        variant="ghost"
        size="icon"
        title="粘贴 (Ctrl+V)"
        aria-label="粘贴"
        disabled={!paste.enabled}
        onClick={() => paste.run()}
      >
        <ClipboardPasteRegular className="le:size-4" />
      </LubanButton>
      <LubanButton
        variant="ghost"
        size="icon"
        title="重命名 (F2)"
        aria-label="重命名"
        disabled={!rename.enabled}
        onClick={() => rename.run()}
      >
        <RenameRegular className="le:size-4" />
      </LubanButton>
      <LubanButton
        variant="ghost"
        size="icon"
        title="删除 (Delete)"
        aria-label="删除"
        disabled={!remove.enabled}
        onClick={() => remove.run()}
      >
        <DeleteRegular className="le:size-4" />
      </LubanButton>
    </div>
  );
});

/**
 * LUBAN 产品命令栏：
 * 左侧边栏开关 | 新建文件夹分裂按钮 | 可配置 primaryAction | 编辑组 | 右侧（操作/排序/布局/预览开关）。
 */
export const CommandBar = memo(function CommandBar({ primaryAction }: CommandBarProps) {
  const storeApi = useFinderStoreApi();
  const {
    sidebarOpen,
    toggleSidebar,
    previewOpen,
    togglePreview,
    showHidden,
    setShowHidden,
    viewMode,
    setViewMode,
    activeTagId,
    refreshActiveTag,
  } = useLubanView();

  const newFolder = useExplorerCommand("newFolder");
  const newFile = useExplorerCommand("newFile");
  const selectAll = useExplorerCommand("selectAll");
  const refresh = useExplorerCommand("refresh");
  const suppressNewMenuCloseFocusRef = useRef(false);

  const sortColumn = useFinderStore((s) => s.sort.column);
  const sortDirection = useFinderStore((s) => s.sort.direction);

  const canCreateAny = newFolder.enabled || newFile.enabled;

  const handlePrimaryActionClick = useCallback(() => {
    if (!primaryAction || primaryAction.disabled) return;
    const state = storeApi.getState();
    primaryAction.onClick({
      currentPath: state.currentPath,
      selectedItems: selectSelectedItems(state),
    });
  }, [primaryAction, storeApi]);

  const handleSortColumnChange = useCallback(
    (column: string) => {
      storeApi.getState().setSort({
        column: column as SortColumn,
        direction: storeApi.getState().sort.direction,
      });
    },
    [storeApi]
  );

  const handleSortDirectionChange = useCallback(
    (direction: string) => {
      storeApi.getState().setSort({
        column: storeApi.getState().sort.column,
        direction: direction as SortDirection,
      });
    },
    [storeApi]
  );

  const handleRefresh = useCallback(() => {
    if (activeTagId) {
      refreshActiveTag();
      return;
    }
    void refresh.run();
  }, [activeTagId, refresh, refreshActiveTag]);

  return (
    <div
      data-slot="command-bar"
      className="le:flex le:h-[var(--luban-size-48)] le:min-w-0 le:shrink-0 le:items-center le:gap-2 le:overflow-hidden le:border-b le:border-luban-divider le:bg-luban-panel le:px-3"
    >
      <LubanButton
        variant="ghost"
        size="icon"
        aria-label="切换侧边栏"
        aria-pressed={sidebarOpen}
        title={sidebarOpen ? "收起侧边栏" : "展开侧边栏"}
        onClick={toggleSidebar}
      >
        {sidebarOpen ? (
          <PanelLeftContractRegular className="le:size-4" />
        ) : (
          <PanelLeftExpandRegular className="le:size-4" />
        )}
      </LubanButton>

      <LubanSplitButton
        disabled={!canCreateAny}
        aria-label="新建文件夹"
        dropdownAriaLabel="更多新建选项"
        onClick={() => {
          if (newFolder.enabled) {
            void newFolder.run();
          }
        }}
        triggerSlot={
          <LubanDropdownMenu>
            <LubanDropdownMenuTrigger asChild>
              <button
                type="button"
                disabled={!canCreateAny}
                aria-label="更多新建选项"
                className="le-focus-ring le:flex le:h-full le:w-8 le:shrink-0 le:cursor-pointer le:items-center le:justify-center le:border-0 le:bg-transparent le:p-0 le:text-inherit le:hover:bg-luban-hover le:active:bg-luban-active le:disabled:pointer-events-none"
              >
                <ChevronDownRegular className="le:size-4 le:shrink-0" />
              </button>
            </LubanDropdownMenuTrigger>
            <LubanDropdownMenuContent
              align="start"
              onCloseAutoFocus={(event) => {
                if (suppressNewMenuCloseFocusRef.current) {
                  suppressNewMenuCloseFocusRef.current = false;
                  event.preventDefault();
                }
              }}
            >
              <LubanDropdownMenuItem
                icon={<FolderAddRegular className="le:size-4" />}
                disabled={!newFolder.enabled}
                onSelect={() => {
                  suppressNewMenuCloseFocusRef.current = true;
                  void newFolder.run();
                }}
              >
                新建文件夹
              </LubanDropdownMenuItem>
              <LubanDropdownMenuItem
                icon={<DocumentRegular className="le:size-4" />}
                disabled={!newFile.enabled}
                onSelect={() => {
                  suppressNewMenuCloseFocusRef.current = true;
                  void newFile.run();
                }}
              >
                新建文本文档
              </LubanDropdownMenuItem>
            </LubanDropdownMenuContent>
          </LubanDropdownMenu>
        }
      >
        <FolderAddRegular className="le:size-4 le:shrink-0" />
        <span>新建文件夹</span>
      </LubanSplitButton>

      {primaryAction && (
        <LubanButton
          variant="primary"
          size="md"
          data-slot="primary-action-button"
          disabled={primaryAction.disabled}
          onClick={handlePrimaryActionClick}
        >
          {primaryAction.icon}
          <span>{primaryAction.label}</span>
        </LubanButton>
      )}

      <span aria-hidden="true" className="le:h-5 le:w-px le:shrink-0 le:bg-luban-divider" />

      <CommandSelectionActions />

      <div className="le:ms-auto le:flex le:shrink-0 le:items-center le:gap-1.5">
        <LubanDropdownMenu>
          <LubanDropdownMenuTrigger asChild>
            <LubanButton variant="ghost" size="sm" aria-label="操作">
              <MoreHorizontalRegular className="le:size-4" />
              <span>操作</span>
              <ChevronDownRegular className="le:size-3 le:text-luban-secondary" />
            </LubanButton>
          </LubanDropdownMenuTrigger>
          <LubanDropdownMenuContent align="end">
            <LubanDropdownMenuCheckboxItem
              checked={showHidden}
              onCheckedChange={(checked) => setShowHidden(checked === true)}
            >
              显示隐藏文件
            </LubanDropdownMenuCheckboxItem>
            <LubanDropdownMenuSeparator />
            <LubanDropdownMenuItem
              icon={<SelectAllOnRegular className="le:size-4" />}
              disabled={!selectAll.enabled}
              onSelect={() => selectAll.run()}
            >
              全选
            </LubanDropdownMenuItem>
            <LubanDropdownMenuItem
              icon={<ArrowClockwiseRegular className="le:size-4" />}
              onSelect={handleRefresh}
            >
              刷新
            </LubanDropdownMenuItem>
          </LubanDropdownMenuContent>
        </LubanDropdownMenu>

        <LubanDropdownMenu>
          <LubanDropdownMenuTrigger asChild>
            <LubanButton variant="ghost" size="sm" aria-label="排序">
              <ArrowSortRegular className="le:size-4" />
              <span>排序</span>
              <ChevronDownRegular className="le:size-3 le:text-luban-secondary" />
            </LubanButton>
          </LubanDropdownMenuTrigger>
          <LubanDropdownMenuContent align="end">
            <LubanDropdownMenuRadioGroup value={sortColumn} onValueChange={handleSortColumnChange}>
              <LubanDropdownMenuRadioItem value="name">名称</LubanDropdownMenuRadioItem>
              <LubanDropdownMenuRadioItem value="modifiedAt">修改日期</LubanDropdownMenuRadioItem>
              <LubanDropdownMenuRadioItem value="kind">类型</LubanDropdownMenuRadioItem>
              <LubanDropdownMenuRadioItem value="size">大小</LubanDropdownMenuRadioItem>
            </LubanDropdownMenuRadioGroup>
            <LubanDropdownMenuSeparator />
            <LubanDropdownMenuRadioGroup
              value={sortDirection}
              onValueChange={handleSortDirectionChange}
            >
              <LubanDropdownMenuRadioItem value="ascending">递增</LubanDropdownMenuRadioItem>
              <LubanDropdownMenuRadioItem value="descending">递减</LubanDropdownMenuRadioItem>
            </LubanDropdownMenuRadioGroup>
          </LubanDropdownMenuContent>
        </LubanDropdownMenu>

        <LubanDropdownMenu>
          <LubanDropdownMenuTrigger asChild>
            <LubanButton variant="ghost" size="sm" aria-label="布局">
              {renderViewIcon(viewMode)}
              <span>布局</span>
              <ChevronDownRegular className="le:size-3 le:text-luban-secondary" />
            </LubanButton>
          </LubanDropdownMenuTrigger>
          <LubanDropdownMenuContent align="end">
            <LubanDropdownMenuRadioGroup
              value={viewMode}
              onValueChange={(value) => setViewMode(value as LubanViewMode)}
            >
              {VIEW_MODE_OPTIONS.map((option) => (
                <LubanDropdownMenuRadioItem key={option.value} value={option.value}>
                  {option.label}
                </LubanDropdownMenuRadioItem>
              ))}
            </LubanDropdownMenuRadioGroup>
          </LubanDropdownMenuContent>
        </LubanDropdownMenu>

        <LubanButton
          variant="ghost"
          size="icon"
          aria-label="切换预览面板"
          aria-pressed={previewOpen}
          title={previewOpen ? "隐藏预览面板" : "显示预览面板"}
          onClick={togglePreview}
        >
          {previewOpen ? (
            <PanelRightContractRegular className="le:size-4" />
          ) : (
            <PanelRightExpandRegular className="le:size-4" />
          )}
        </LubanButton>
      </div>
    </div>
  );
});
