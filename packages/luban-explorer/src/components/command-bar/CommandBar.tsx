import type { SortColumn, SortDirection } from "@win-explorer/core";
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
  LubanIcon,
  type LubanIconName,
  LubanSplitButton,
  cn,
} from "@win-explorer/ui/luban";
import { memo, useCallback, useRef, useState } from "react";
import {
  useExplorerCommand,
  useExplorerCommands,
  useFinderStore,
  useFinderStoreApi,
  useIsInsideLubanWindow,
  useLubanLayout,
} from "../../context";
import { resolveSelectedItems } from "../../hooks/useDisplayedItems";
import type { LubanPrimaryAction, LubanViewMode } from "../../types";

export interface CommandBarProps {
  /** 命令栏主业务按钮扩展位（不传时不渲染、不占位） */
  primaryAction?: LubanPrimaryAction;
}

const VIEW_MODE_OPTIONS: ReadonlyArray<{
  value: LubanViewMode;
  label: string;
  icon: LubanIconName;
  activeIcon: LubanIconName;
}> = [
  {
    value: "large-icons",
    label: "大图标",
    icon: "view-large",
    activeIcon: "view-large-active",
  },
  {
    value: "medium-icons",
    label: "中图标",
    icon: "view-medium",
    activeIcon: "view-medium-active",
  },
  {
    value: "small-icons",
    label: "小图标",
    icon: "view-small",
    activeIcon: "view-small-active",
  },
  {
    value: "list",
    label: "列表",
    icon: "view-list",
    activeIcon: "view-list-active",
  },
  {
    value: "details",
    label: "详细信息",
    icon: "view-details",
    activeIcon: "view-details-active",
  },
  {
    value: "columns",
    label: "分栏",
    icon: "view-columns",
    activeIcon: "view-columns-active",
  },
];

const PRIMARY_BG_ENABLED =
  "linear-gradient(107.86deg, rgb(16, 165, 238) 18.82%, rgb(15, 88, 237) 81.18%)";
const PRIMARY_BG_DISABLED =
  "linear-gradient(107.86deg, rgb(185, 188, 190) 18.82%, rgb(153, 158, 168) 81.18%)";
const PRIMARY_ICON_BG_ENABLED =
  "linear-gradient(147.65deg, rgb(58, 134, 245) 7.11%, rgb(56, 39, 207) 92.89%)";
const PRIMARY_ICON_BG_DISABLED =
  "linear-gradient(147.65deg, rgb(177, 177, 177) 7.11%, rgb(141, 141, 141) 92.89%)";

/**
 * 编辑按钮组（剪切/复制/粘贴/重命名/删除）：独立订阅自身禁用态，避免选区变化牵动其余菜单。
 * 视觉上图标为 20×20、间距 24px（中心距精确对齐 Figma 44px），热区仍保留 28×28。
 */
const CommandSelectionActions = memo(function CommandSelectionActions() {
  const cut = useExplorerCommand("cut");
  const copy = useExplorerCommand("copy");
  const paste = useExplorerCommand("paste");
  const rename = useExplorerCommand("rename");
  const remove = useExplorerCommand("delete");

  return (
    <div className="le:flex le:shrink-0 le:items-center le:gap-6">
      <LubanButton
        variant="ghost"
        size="icon-sm"
        title="剪切 (Ctrl+X)"
        aria-label="剪切"
        disabled={!cut.enabled}
        onClick={() => cut.run()}
        className={cn("le:-mx-1 le:size-7", !cut.enabled && "le:opacity-35")}
      >
        <LubanIcon name="cut" size={20} />
      </LubanButton>
      <LubanButton
        variant="ghost"
        size="icon-sm"
        title="复制 (Ctrl+C)"
        aria-label="复制"
        disabled={!copy.enabled}
        onClick={() => copy.run()}
        className={cn("le:-mx-1 le:size-7", !copy.enabled && "le:opacity-35")}
      >
        <LubanIcon name="copy" size={20} />
      </LubanButton>
      <LubanButton
        variant="ghost"
        size="icon-sm"
        title="粘贴 (Ctrl+V)"
        aria-label="粘贴"
        disabled={!paste.enabled}
        onClick={() => paste.run()}
        className={cn("le:-mx-1 le:size-7", !paste.enabled && "le:opacity-35")}
      >
        <LubanIcon name="paste" size={20} />
      </LubanButton>
      <LubanButton
        variant="ghost"
        size="icon-sm"
        title="重命名 (F2)"
        aria-label="重命名"
        disabled={!rename.enabled}
        onClick={() => rename.run()}
        className={cn("le:-mx-1 le:size-7", !rename.enabled && "le:opacity-35")}
      >
        <LubanIcon name="rename" size={20} />
      </LubanButton>
      <LubanButton
        variant="ghost"
        size="icon-sm"
        title="删除 (Delete)"
        aria-label="删除"
        disabled={!remove.enabled}
        onClick={() => remove.run()}
        className={cn("le:-mx-1 le:size-7", !remove.enabled && "le:opacity-35")}
      >
        <LubanIcon name="delete" size={20} />
      </LubanButton>
    </div>
  );
});

/**
 * LUBAN 产品命令栏：
 * 侧栏开关 | 分隔线 | 新建文件夹分裂按钮 | 可配置 primaryAction | 分隔线 | 编辑组 | 右侧（操作/排序/布局/预览开关）。
 */
export const CommandBar = memo(function CommandBar({ primaryAction }: CommandBarProps) {
  const storeApi = useFinderStoreApi();
  const { getDisplayedItems } = useExplorerCommands();
  const isInsideWindow = useIsInsideLubanWindow();
  const {
    sidebarOpen,
    toggleSidebar,
    previewOpen,
    togglePreview,
    showHidden,
    setShowHidden,
    viewMode,
    setViewMode,
  } = useLubanLayout();

  const newFolder = useExplorerCommand("newFolder");
  const newFile = useExplorerCommand("newFile");
  const selectAll = useExplorerCommand("selectAll");
  const refresh = useExplorerCommand("refresh");
  const suppressNewMenuCloseFocusRef = useRef(false);

  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [primaryMenuOpen, setPrimaryMenuOpen] = useState(false);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [layoutMenuOpen, setLayoutMenuOpen] = useState(false);

  const sortColumn = useFinderStore((s) => s.sort.column);
  const sortDirection = useFinderStore((s) => s.sort.direction);

  const canCreateAny = newFolder.enabled || newFile.enabled;
  const sidebarActiveHighlight = !isInsideWindow && sidebarOpen;

  const buildPrimaryActionContext = useCallback(() => {
    const state = storeApi.getState();
    return {
      currentPath: state.currentPath,
      selectedItems: resolveSelectedItems(state, getDisplayedItems()),
    };
  }, [getDisplayedItems, storeApi]);

  const handlePrimaryActionClick = useCallback(() => {
    if (!primaryAction || primaryAction.disabled || !primaryAction.onClick) return;
    primaryAction.onClick(buildPrimaryActionContext());
  }, [buildPrimaryActionContext, primaryAction]);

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

  return (
    <div
      data-slot="command-bar"
      className={cn(
        "le:flex le:h-[var(--luban-size-48)] le:min-w-0 le:shrink-0 le:items-center le:gap-6 le:overflow-hidden le:px-4",
        !isInsideWindow
          ? "le:border-0 le:border-b le:border-solid le:border-luban-divider le:bg-luban-content"
          : "le:bg-luban-panel"
      )}
    >
      <LubanButton
        variant="ghost"
        size="icon-sm"
        aria-label="切换侧边栏"
        aria-pressed={sidebarOpen}
        title={sidebarOpen ? "收起侧边栏" : "展开侧边栏"}
        onClick={toggleSidebar}
        className={cn(
          sidebarActiveHighlight
            ? "le:-mx-2 le:h-8 le:w-9 le:rounded-luban-6 le:bg-luban-hover le:hover:bg-luban-hover"
            : "le:-mx-1 le:size-7"
        )}
      >
        <LubanIcon
          name={sidebarActiveHighlight ? "sidebar-left-active" : "sidebar-left"}
          size={20}
        />
      </LubanButton>

      <span aria-hidden="true" className="le:h-4 le:w-px le:shrink-0 le:bg-luban-divider" />

      <LubanSplitButton
        disabled={!canCreateAny}
        aria-label="新建文件夹"
        dropdownAriaLabel="更多新建选项"
        className="le:w-[148px]"
        onClick={() => {
          if (newFolder.enabled) {
            void newFolder.run();
          }
        }}
        triggerSlot={
          <LubanDropdownMenu open={newMenuOpen} onOpenChange={setNewMenuOpen}>
            <LubanDropdownMenuTrigger asChild>
              <button
                type="button"
                disabled={!canCreateAny}
                aria-label="更多新建选项"
                className="le-focus-ring le:flex le:h-full le:w-[39px] le:shrink-0 le:cursor-pointer le:items-center le:justify-center le:border-0 le:bg-transparent le:p-0 le:text-inherit le:hover:bg-luban-hover le:active:bg-luban-active le:disabled:pointer-events-none"
              >
                <LubanIcon
                  name="dropdown-chevron"
                  size={16}
                  className={cn(
                    "le:transition-transform le:duration-150",
                    newMenuOpen && "le:rotate-180"
                  )}
                />
              </button>
            </LubanDropdownMenuTrigger>
            <LubanDropdownMenuContent
              align="start"
              alignOffset={-109}
              className="le:w-[168px]"
              onCloseAutoFocus={(event) => {
                if (suppressNewMenuCloseFocusRef.current) {
                  suppressNewMenuCloseFocusRef.current = false;
                  event.preventDefault();
                }
              }}
            >
              <LubanDropdownMenuItem
                icon={<LubanIcon name="folder-new" size={16} />}
                disabled={!newFolder.enabled}
                onSelect={() => {
                  suppressNewMenuCloseFocusRef.current = true;
                  void newFolder.run();
                }}
              >
                文件夹
              </LubanDropdownMenuItem>
              <LubanDropdownMenuItem
                icon={<LubanIcon name="file-new" size={16} />}
                disabled={!newFile.enabled}
                onSelect={() => {
                  suppressNewMenuCloseFocusRef.current = true;
                  void newFile.run();
                }}
              >
                文本文档
              </LubanDropdownMenuItem>
            </LubanDropdownMenuContent>
          </LubanDropdownMenu>
        }
      >
        <LubanIcon name="folder-new" size={16} />
        <span>新建文件夹</span>
      </LubanSplitButton>

      {primaryAction &&
        (primaryAction.items && primaryAction.items.length > 0 ? (
          <LubanDropdownMenu open={primaryMenuOpen} onOpenChange={setPrimaryMenuOpen}>
            <LubanDropdownMenuTrigger asChild>
              <LubanButton
                variant="primary"
                size="md"
                data-slot="primary-action-button"
                disabled={primaryAction.disabled}
                className={cn(
                  "le-text-action le:h-[var(--luban-size-32)] le:gap-2.5 le:overflow-hidden le:rounded-luban-6 le:border-0 le:disabled:opacity-100"
                )}
                style={{
                  paddingLeft: primaryAction.icon ? 0 : 12,
                  paddingRight: 10,
                  backgroundImage: primaryAction.disabled
                    ? PRIMARY_BG_DISABLED
                    : PRIMARY_BG_ENABLED,
                }}
              >
                {primaryAction.icon && (
                  <span
                    className="le:flex le:size-8 le:shrink-0 le:items-center le:justify-center le:rounded-l-luban-6 le:rounded-r-none"
                    style={{
                      backgroundImage: primaryAction.disabled
                        ? PRIMARY_ICON_BG_DISABLED
                        : PRIMARY_ICON_BG_ENABLED,
                    }}
                  >
                    {primaryAction.icon}
                  </span>
                )}
                <span
                  className={cn(
                    "le:flex le:items-center le:gap-1.5",
                    primaryAction.disabled && "le:opacity-50"
                  )}
                >
                  <span>{primaryAction.label}</span>
                  <LubanIcon
                    name="dropdown-chevron"
                    size={14}
                    className={cn(
                      "le:brightness-0 le:invert le:transition-transform le:duration-150",
                      primaryMenuOpen && "le:rotate-180"
                    )}
                  />
                </span>
              </LubanButton>
            </LubanDropdownMenuTrigger>
            <LubanDropdownMenuContent
              align="start"
              style={{
                width: "var(--radix-dropdown-menu-trigger-width)",
                minWidth: 0,
                maxWidth: "var(--radix-dropdown-menu-trigger-width)",
              }}
            >
              {primaryAction.items.map((item) => (
                <LubanDropdownMenuItem
                  key={item.id}
                  disabled={item.disabled}
                  onSelect={() => item.onSelect(buildPrimaryActionContext())}
                >
                  {item.label}
                </LubanDropdownMenuItem>
              ))}
            </LubanDropdownMenuContent>
          </LubanDropdownMenu>
        ) : (
          <LubanButton
            variant="primary"
            size="md"
            data-slot="primary-action-button"
            disabled={primaryAction.disabled}
            onClick={handlePrimaryActionClick}
            className="le-text-action le:h-[var(--luban-size-32)] le:gap-3 le:overflow-hidden le:rounded-luban-6 le:border-0 le:disabled:opacity-100"
            style={{
              paddingLeft: primaryAction.icon ? 0 : 12,
              paddingRight: 12,
              backgroundImage: primaryAction.disabled ? PRIMARY_BG_DISABLED : PRIMARY_BG_ENABLED,
            }}
          >
            {primaryAction.icon && (
              <span
                className="le:flex le:size-8 le:shrink-0 le:items-center le:justify-center le:rounded-l-luban-6 le:rounded-r-none"
                style={{
                  backgroundImage: primaryAction.disabled
                    ? PRIMARY_ICON_BG_DISABLED
                    : PRIMARY_ICON_BG_ENABLED,
                }}
              >
                {primaryAction.icon}
              </span>
            )}
            <span className={cn(primaryAction.disabled && "le:opacity-50")}>
              {primaryAction.label}
            </span>
          </LubanButton>
        ))}

      <span aria-hidden="true" className="le:h-4 le:w-px le:shrink-0 le:bg-luban-divider" />

      <CommandSelectionActions />

      <div className="le:ms-auto le:flex le:shrink-0 le:items-center le:gap-6">
        <div className="le:flex le:shrink-0 le:items-center">
          <LubanDropdownMenu open={actionsMenuOpen} onOpenChange={setActionsMenuOpen}>
            <LubanDropdownMenuTrigger asChild>
              <LubanButton
                variant="ghost"
                size="sm"
                aria-label="操作"
                className={cn(
                  "le:h-8 le:w-[96px] le:gap-2 le:rounded-luban-6 le:px-3",
                  actionsMenuOpen && "le:bg-luban-hover"
                )}
              >
                <LubanIcon name="menu-actions" size={20} />
                <span className="le:flex le:items-center le:gap-1">
                  <span className="le:text-luban-strong">操作</span>
                  <LubanIcon
                    name="dropdown-chevron"
                    size={16}
                    className={cn(
                      "le:transition-transform le:duration-150",
                      actionsMenuOpen && "le:rotate-180"
                    )}
                  />
                </span>
              </LubanButton>
            </LubanDropdownMenuTrigger>
            <LubanDropdownMenuContent align="start" className="le:w-max le:min-w-[168px]">
              <LubanDropdownMenuCheckboxItem
                variant="switch"
                icon={
                  <LubanIcon name={showHidden ? "hidden-file-active" : "hidden-file"} size={16} />
                }
                checked={showHidden}
                onCheckedChange={(checked) => setShowHidden(checked === true)}
              >
                显示隐藏文件
              </LubanDropdownMenuCheckboxItem>
              <LubanDropdownMenuSeparator />
              <LubanDropdownMenuItem
                icon={<LubanIcon name="select-all" size={16} />}
                disabled={!selectAll.enabled}
                onSelect={() => selectAll.run()}
              >
                全选
              </LubanDropdownMenuItem>
              <LubanDropdownMenuItem
                icon={<LubanIcon name="nav-refresh" size={16} />}
                disabled={!refresh.enabled}
                onSelect={() => void refresh.run()}
              >
                刷新
              </LubanDropdownMenuItem>
            </LubanDropdownMenuContent>
          </LubanDropdownMenu>

          <LubanDropdownMenu open={sortMenuOpen} onOpenChange={setSortMenuOpen}>
            <LubanDropdownMenuTrigger asChild>
              <LubanButton
                variant="ghost"
                size="sm"
                aria-label="排序"
                className={cn(
                  "le:h-8 le:w-[96px] le:gap-2 le:rounded-luban-6 le:px-3",
                  sortMenuOpen && "le:bg-luban-hover"
                )}
              >
                <LubanIcon name="menu-sort" size={20} />
                <span className="le:flex le:items-center le:gap-1">
                  <span className="le:text-luban-strong">排序</span>
                  <LubanIcon
                    name="dropdown-chevron"
                    size={16}
                    className={cn(
                      "le:transition-transform le:duration-150",
                      sortMenuOpen && "le:rotate-180"
                    )}
                  />
                </span>
              </LubanButton>
            </LubanDropdownMenuTrigger>
            <LubanDropdownMenuContent align="start" className="le:w-[124px]">
              <LubanDropdownMenuRadioGroup
                value={sortColumn}
                onValueChange={handleSortColumnChange}
              >
                <LubanDropdownMenuRadioItem value="name">名称</LubanDropdownMenuRadioItem>
                <LubanDropdownMenuRadioItem value="size">大小</LubanDropdownMenuRadioItem>
                <LubanDropdownMenuRadioItem value="kind">类型</LubanDropdownMenuRadioItem>
                <LubanDropdownMenuRadioItem value="modifiedAt">修改日期</LubanDropdownMenuRadioItem>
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

          <LubanDropdownMenu open={layoutMenuOpen} onOpenChange={setLayoutMenuOpen}>
            <LubanDropdownMenuTrigger asChild>
              <LubanButton
                variant="ghost"
                size="sm"
                aria-label="布局"
                className={cn(
                  "le:h-8 le:w-[96px] le:gap-2 le:rounded-luban-6 le:px-3",
                  layoutMenuOpen && "le:bg-luban-hover"
                )}
              >
                <LubanIcon name="menu-layout" size={20} />
                <span className="le:flex le:items-center le:gap-1">
                  <span className="le:text-luban-strong">布局</span>
                  <LubanIcon
                    name="dropdown-chevron"
                    size={16}
                    className={cn(
                      "le:transition-transform le:duration-150",
                      layoutMenuOpen && "le:rotate-180"
                    )}
                  />
                </span>
              </LubanButton>
            </LubanDropdownMenuTrigger>
            <LubanDropdownMenuContent align="start" className="le:w-[124px]">
              <LubanDropdownMenuRadioGroup
                value={viewMode}
                onValueChange={(value) => setViewMode(value as LubanViewMode)}
              >
                {VIEW_MODE_OPTIONS.map((option) => (
                  <LubanDropdownMenuRadioItem
                    key={option.value}
                    value={option.value}
                    indicatorStyle="none"
                    icon={
                      <LubanIcon
                        name={viewMode === option.value ? option.activeIcon : option.icon}
                        size={16}
                      />
                    }
                  >
                    {option.label}
                  </LubanDropdownMenuRadioItem>
                ))}
              </LubanDropdownMenuRadioGroup>
            </LubanDropdownMenuContent>
          </LubanDropdownMenu>
        </div>

        <span
          aria-hidden="true"
          className="le:-ml-3 le:h-4 le:w-px le:shrink-0 le:bg-luban-divider"
        />

        <LubanButton
          variant="ghost"
          size="icon-sm"
          aria-label="切换预览面板"
          aria-pressed={previewOpen}
          title={previewOpen ? "隐藏预览面板" : "显示预览面板"}
          onClick={togglePreview}
          className={cn(
            previewOpen
              ? "le:-mx-2 le:h-8 le:w-9 le:rounded-luban-6 le:bg-luban-hover le:hover:bg-luban-hover"
              : "le:-mx-1 le:size-7"
          )}
        >
          <LubanIcon name={previewOpen ? "sidebar-right-active" : "sidebar-toggle"} size={20} />
        </LubanButton>
      </div>
    </div>
  );
});
