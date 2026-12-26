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
import type { SortColumn, SortDirection } from "@win-explorer/core";
import {
  WinButton,
  WinDivider,
  WinDropdownMenu,
  WinDropdownMenuContent,
  WinDropdownMenuItem,
  WinDropdownMenuRadioGroup,
  WinDropdownMenuRadioItem,
  WinDropdownMenuSeparator,
  WinDropdownMenuSub,
  WinDropdownMenuSubContent,
  WinDropdownMenuSubTrigger,
  WinDropdownMenuTrigger,
} from "@win-explorer/ui";
import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  type ExplorerViewMode,
  useExplorerCommand,
  useFinderStore,
  useFinderStoreApi,
  useFinderViewMode,
} from "../../context";

const labelButton = "we:h-8 we:w-(--we-explorer-command-label-width) we:shrink-0";
const iconButton = "we:h-8 we:w-(--we-explorer-command-icon-width) we:shrink-0";
const commandDivider =
  "we:mx-0 we:shrink-0 we:data-[orientation=vertical]:h-(--we-explorer-command-divider-height) we:data-[orientation=vertical]:w-(--we-explorer-command-divider-width)";

export type CommandOverflowId = "cut" | "copy" | "paste" | "rename" | "delete" | "sort" | "view";

/** 窄容器下从右往左优先收纳进 “...” 菜单的顺序 */
const OVERFLOW_PRIORITY: readonly CommandOverflowId[] = [
  "view",
  "sort",
  "delete",
  "rename",
  "paste",
  "copy",
  "cut",
];

const EDIT_IDS: readonly CommandOverflowId[] = ["cut", "copy", "paste", "rename", "delete"];
const VIEW_GROUP_IDS: readonly CommandOverflowId[] = ["sort", "view"];

/** 命令栏各部分的像素尺寸，来自 explorer.css 里的 `--we-explorer-command-*` 变量 */
export interface CommandBarMetrics {
  inset: number;
  gap: number;
  labelWidth: number;
  iconWidth: number;
  dividerWidth: number;
  overflowWidth: number;
}

const METRIC_VARS: Record<keyof CommandBarMetrics, string> = {
  inset: "--we-explorer-command-inset",
  gap: "--we-explorer-command-button-gap",
  labelWidth: "--we-explorer-command-label-width",
  iconWidth: "--we-explorer-command-icon-width",
  dividerWidth: "--we-explorer-command-divider-width",
  overflowWidth: "--we-explorer-command-overflow-width",
};

/** 读取命令栏的尺寸变量；样式表没有加载时返回 null，此时不做收纳。 */
export function readCommandBarMetrics(el: Element): CommandBarMetrics | null {
  const style = getComputedStyle(el);
  const metrics = {} as CommandBarMetrics;
  for (const [key, name] of Object.entries(METRIC_VARS) as [keyof CommandBarMetrics, string][]) {
    const value = Number.parseFloat(style.getPropertyValue(name));
    if (!Number.isFinite(value)) return null;
    metrics[key] = value;
  }
  return metrics;
}

function measureBarWidth(hidden: ReadonlySet<CommandOverflowId>, m: CommandBarMetrics): number {
  // 新建按钮
  const widths: number[] = [m.labelWidth];

  for (const id of EDIT_IDS) {
    if (!hidden.has(id)) widths.push(m.iconWidth);
  }

  const visibleViewGroup = VIEW_GROUP_IDS.filter((id) => !hidden.has(id));
  if (visibleViewGroup.length > 0) {
    widths.push(m.dividerWidth);
    widths.push(...visibleViewGroup.map(() => m.labelWidth));
  }

  widths.push(m.dividerWidth, m.overflowWidth);

  const itemsWidth = widths.reduce((sum, w) => sum + w, 0);
  return m.inset * 2 + itemsWidth + (widths.length - 1) * m.gap;
}

/**
 * 根据命令栏当前可用宽度，按 Win11 习惯从右往左计算需要收纳进 “...” 菜单的操作项。
 * 返回数组为空表示当前宽度足以放下全部按钮；无布局环境（availableWidth <= 0）默认不收纳。
 */
export function computeCommandOverflowIds(
  availableWidth: number,
  metrics: CommandBarMetrics
): CommandOverflowId[] {
  if (availableWidth <= 0) return [];
  const hidden = new Set<CommandOverflowId>();
  if (measureBarWidth(hidden, metrics) <= availableWidth) return [];

  for (const id of OVERFLOW_PRIORITY) {
    hidden.add(id);
    if (measureBarWidth(hidden, metrics) <= availableWidth) {
      break;
    }
  }
  return [...hidden];
}

function sameIdList(a: readonly CommandOverflowId[], b: readonly CommandOverflowId[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

interface CommandSelectionActionsProps {
  hiddenSet: ReadonlySet<CommandOverflowId>;
}

/**
 * 选区操作按钮组（剪切/复制/粘贴/重命名/删除）：
 * 独立订阅自身禁用态，避免选区在 0 与非 0 间切换时牵动新建、排序、查看三个下拉菜单重渲染。
 */
const CommandSelectionActions = memo(function CommandSelectionActions({
  hiddenSet,
}: CommandSelectionActionsProps) {
  const cut = useExplorerCommand("cut");
  const copy = useExplorerCommand("copy");
  const paste = useExplorerCommand("paste");
  const rename = useExplorerCommand("rename");
  const remove = useExplorerCommand("delete");

  return (
    <>
      {!hiddenSet.has("cut") && (
        <WinButton
          size="icon"
          title="剪切 (Ctrl+X)"
          aria-label="剪切"
          className={iconButton}
          disabled={!cut.enabled}
          onClick={() => cut.run()}
        >
          <CutRegular className="we:size-4" />
        </WinButton>
      )}
      {!hiddenSet.has("copy") && (
        <WinButton
          size="icon"
          title="复制 (Ctrl+C)"
          aria-label="复制"
          className={iconButton}
          disabled={!copy.enabled}
          onClick={() => copy.run()}
        >
          <CopyRegular className="we:size-4" />
        </WinButton>
      )}
      {!hiddenSet.has("paste") && (
        <WinButton
          size="icon"
          title="粘贴 (Ctrl+V)"
          aria-label="粘贴"
          className={iconButton}
          disabled={!paste.enabled}
          onClick={() => paste.run()}
        >
          <ClipboardPasteRegular className="we:size-4" />
        </WinButton>
      )}
      {!hiddenSet.has("rename") && (
        <WinButton
          size="icon"
          title="重命名 (F2)"
          aria-label="重命名"
          className={iconButton}
          disabled={!rename.enabled}
          onClick={() => rename.run()}
        >
          <RenameRegular className="we:size-4" />
        </WinButton>
      )}
      {!hiddenSet.has("delete") && (
        <WinButton
          size="icon"
          title="删除 (Delete)"
          aria-label="删除"
          className={iconButton}
          disabled={!remove.enabled}
          onClick={() => remove.run()}
        >
          <DeleteRegular className="we:size-4" />
        </WinButton>
      )}
    </>
  );
});

interface CommandOverflowMenuProps {
  hiddenSet: ReadonlySet<CommandOverflowId>;
  sortColumn: SortColumn;
  sortDirection: SortDirection;
  viewMode: ExplorerViewMode;
  onSortColumnChange: (column: string) => void;
  onSortDirectionChange: (direction: string) => void;
  onViewModeChange: (mode: ExplorerViewMode) => void;
}

/** 窄容器下收纳被隐藏命令按钮的 “...” 下拉菜单 */
const CommandOverflowMenu = memo(function CommandOverflowMenu({
  hiddenSet,
  sortColumn,
  sortDirection,
  viewMode,
  onSortColumnChange,
  onSortDirectionChange,
  onViewModeChange,
}: CommandOverflowMenuProps) {
  const cut = useExplorerCommand("cut");
  const copy = useExplorerCommand("copy");
  const paste = useExplorerCommand("paste");
  const rename = useExplorerCommand("rename");
  const remove = useExplorerCommand("delete");

  const hasHiddenEdit = EDIT_IDS.some((id) => hiddenSet.has(id));
  const hasHiddenViewGroup = VIEW_GROUP_IDS.some((id) => hiddenSet.has(id));

  return (
    <WinDropdownMenu>
      <WinDropdownMenuTrigger asChild>
        <WinButton
          size="icon"
          title="查看更多"
          aria-label="查看更多"
          className="we:h-8 we:w-(--we-explorer-command-overflow-width) we:shrink-0"
        >
          <MoreHorizontalRegular className="we:size-4" />
        </WinButton>
      </WinDropdownMenuTrigger>
      <WinDropdownMenuContent align="end">
        {hiddenSet.has("cut") && (
          <WinDropdownMenuItem
            icon={<CutRegular />}
            shortcut="Ctrl+X"
            disabled={!cut.enabled}
            onSelect={() => cut.run()}
          >
            剪切
          </WinDropdownMenuItem>
        )}
        {hiddenSet.has("copy") && (
          <WinDropdownMenuItem
            icon={<CopyRegular />}
            shortcut="Ctrl+C"
            disabled={!copy.enabled}
            onSelect={() => copy.run()}
          >
            复制
          </WinDropdownMenuItem>
        )}
        {hiddenSet.has("paste") && (
          <WinDropdownMenuItem
            icon={<ClipboardPasteRegular />}
            shortcut="Ctrl+V"
            disabled={!paste.enabled}
            onSelect={() => paste.run()}
          >
            粘贴
          </WinDropdownMenuItem>
        )}
        {hiddenSet.has("rename") && (
          <WinDropdownMenuItem
            icon={<RenameRegular />}
            shortcut="F2"
            disabled={!rename.enabled}
            onSelect={() => rename.run()}
          >
            重命名
          </WinDropdownMenuItem>
        )}
        {hiddenSet.has("delete") && (
          <WinDropdownMenuItem
            icon={<DeleteRegular />}
            shortcut="Delete"
            disabled={!remove.enabled}
            onSelect={() => remove.run()}
          >
            删除
          </WinDropdownMenuItem>
        )}

        {hasHiddenEdit && hasHiddenViewGroup && <WinDropdownMenuSeparator />}

        {hiddenSet.has("sort") && (
          <WinDropdownMenuSub>
            <WinDropdownMenuSubTrigger icon={<ArrowSortRegular />}>排序</WinDropdownMenuSubTrigger>
            <WinDropdownMenuSubContent>
              <WinDropdownMenuRadioGroup value={sortColumn} onValueChange={onSortColumnChange}>
                <WinDropdownMenuRadioItem value="name">名称</WinDropdownMenuRadioItem>
                <WinDropdownMenuRadioItem value="modifiedAt">修改日期</WinDropdownMenuRadioItem>
                <WinDropdownMenuRadioItem value="kind">类型</WinDropdownMenuRadioItem>
                <WinDropdownMenuRadioItem value="size">大小</WinDropdownMenuRadioItem>
              </WinDropdownMenuRadioGroup>
              <WinDropdownMenuSeparator />
              <WinDropdownMenuRadioGroup
                value={sortDirection}
                onValueChange={onSortDirectionChange}
              >
                <WinDropdownMenuRadioItem value="ascending">递增</WinDropdownMenuRadioItem>
                <WinDropdownMenuRadioItem value="descending">递减</WinDropdownMenuRadioItem>
              </WinDropdownMenuRadioGroup>
            </WinDropdownMenuSubContent>
          </WinDropdownMenuSub>
        )}

        {hiddenSet.has("view") && (
          <WinDropdownMenuSub>
            <WinDropdownMenuSubTrigger
              icon={viewMode === "large-icons" ? <GridRegular /> : <TextBulletListLtrRegular />}
            >
              查看
            </WinDropdownMenuSubTrigger>
            <WinDropdownMenuSubContent>
              <WinDropdownMenuRadioGroup
                value={viewMode}
                onValueChange={(value) => onViewModeChange(value as ExplorerViewMode)}
              >
                <WinDropdownMenuRadioItem value="large-icons" icon={<GridRegular />}>
                  大图标
                </WinDropdownMenuRadioItem>
                <WinDropdownMenuRadioItem value="details" icon={<TextBulletListLtrRegular />}>
                  详细信息
                </WinDropdownMenuRadioItem>
              </WinDropdownMenuRadioGroup>
            </WinDropdownMenuSubContent>
          </WinDropdownMenuSub>
        )}
      </WinDropdownMenuContent>
    </WinDropdownMenu>
  );
});

/**
 * 顶部命令栏：
 * 新建 | 剪切/复制/粘贴/重命名/删除 | 排序/查看 | 更多。
 * 容器宽度不足时，从右往左将放不下的按钮自动收纳进 “...” 菜单，拉宽后自动还原。
 */
export const CommandBar = memo(function CommandBar() {
  const barRef = useRef<HTMLDivElement>(null);
  const storeApi = useFinderStoreApi();
  const [viewMode, setViewMode] = useFinderViewMode();
  const newFolder = useExplorerCommand("newFolder");
  const newFile = useExplorerCommand("newFile");
  const suppressNewMenuCloseFocusRef = useRef(false);
  const [overflowIds, setOverflowIds] = useState<CommandOverflowId[]>([]);

  const sortColumn = useFinderStore((s) => s.sort.column);
  const sortDirection = useFinderStore((s) => s.sort.direction);

  const canCreateAny = newFolder.enabled || newFile.enabled;

  const updateOverflow = useCallback(() => {
    const el = barRef.current;
    if (!el) return;
    const metrics = el.clientWidth > 0 ? readCommandBarMetrics(el) : null;
    const next = metrics ? computeCommandOverflowIds(el.clientWidth, metrics) : [];
    setOverflowIds((prev) => (sameIdList(prev, next) ? prev : next));
  }, []);

  useLayoutEffect(() => {
    updateOverflow();
    const el = barRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      updateOverflow();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateOverflow]);

  const hiddenSet = useMemo(() => new Set<CommandOverflowId>(overflowIds), [overflowIds]);
  const showViewDivider = !hiddenSet.has("sort") || !hiddenSet.has("view");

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
      ref={barRef}
      data-slot="command-bar"
      className="we:flex we:h-(--we-explorer-command-height) we:min-w-0 we:items-center we:gap-(--we-explorer-command-button-gap) we:overflow-hidden we:bg-(--we-explorer-command-bg) we:px-(--we-explorer-command-inset)"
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
            disabled={!newFolder.enabled}
            onSelect={() => {
              suppressNewMenuCloseFocusRef.current = true;
              newFolder.run();
            }}
          >
            文件夹
          </WinDropdownMenuItem>
          <WinDropdownMenuItem
            icon={<DocumentRegular />}
            disabled={!newFile.enabled}
            onSelect={() => {
              suppressNewMenuCloseFocusRef.current = true;
              newFile.run();
            }}
          >
            文本文档
          </WinDropdownMenuItem>
        </WinDropdownMenuContent>
      </WinDropdownMenu>

      <CommandSelectionActions hiddenSet={hiddenSet} />

      {showViewDivider && <WinDivider orientation="vertical" className={commandDivider} />}

      {!hiddenSet.has("sort") && (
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
      )}

      {!hiddenSet.has("view") && (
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
      )}

      <WinDivider orientation="vertical" className={commandDivider} />

      {overflowIds.length > 0 ? (
        <CommandOverflowMenu
          hiddenSet={hiddenSet}
          sortColumn={sortColumn}
          sortDirection={sortDirection}
          viewMode={viewMode}
          onSortColumnChange={handleSortColumnChange}
          onSortDirectionChange={handleSortDirectionChange}
          onViewModeChange={setViewMode}
        />
      ) : (
        <WinButton
          size="icon"
          title="查看更多"
          aria-label="查看更多"
          className="we:h-8 we:w-(--we-explorer-command-overflow-width) we:shrink-0"
          disabled
        >
          <MoreHorizontalRegular className="we:size-4" />
        </WinButton>
      )}
    </div>
  );
});
