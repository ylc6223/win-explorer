import {
  AddCircleRegular,
  ArrowSortRegular,
  ChevronDownRegular,
  ClipboardPasteRegular,
  CopyRegular,
  CutRegular,
  DeleteRegular,
  MoreHorizontalRegular,
  RenameRegular,
  TextBulletListLtrRegular,
} from "@fluentui/react-icons";
import { WinButton, WinDivider } from "@win-explorer/ui";

/**
 * 顶部命令栏（44px）：
 * 新建 | 剪切/复制/粘贴/重命名/删除 | 排序/查看 | 更多。
 * 注：P0-4 阶段仅呈现高保真 UI 壳层，具体下拉与命令派发将在 P1-3 接入。
 */
export function CommandBar() {
  return (
    <div className="we:flex we:h-[44px] we:items-center we:gap-1 we:border-t we:border-we-border-divider we:bg-we-layer-alt we:px-2.5">
      <WinButton size="md" title="新建">
        <AddCircleRegular className="we:size-4" />
        <span>新建</span>
        <ChevronDownRegular className="we:size-3 we:text-we-secondary" />
      </WinButton>

      <WinDivider orientation="vertical" />

      <WinButton size="icon" title="剪切" aria-label="剪切" disabled>
        <CutRegular className="we:size-4" />
      </WinButton>
      <WinButton size="icon" title="复制" aria-label="复制" disabled>
        <CopyRegular className="we:size-4" />
      </WinButton>
      <WinButton size="icon" title="粘贴" aria-label="粘贴" disabled>
        <ClipboardPasteRegular className="we:size-4" />
      </WinButton>
      <WinButton size="icon" title="重命名" aria-label="重命名" disabled>
        <RenameRegular className="we:size-4" />
      </WinButton>
      <WinButton size="icon" title="删除" aria-label="删除" disabled>
        <DeleteRegular className="we:size-4" />
      </WinButton>

      <WinDivider orientation="vertical" />

      <WinButton size="md" title="排序">
        <ArrowSortRegular className="we:size-4" />
        <span>排序</span>
        <ChevronDownRegular className="we:size-3 we:text-we-secondary" />
      </WinButton>
      <WinButton size="md" title="查看">
        <TextBulletListLtrRegular className="we:size-4" />
        <span>查看</span>
        <ChevronDownRegular className="we:size-3 we:text-we-secondary" />
      </WinButton>

      <WinDivider orientation="vertical" />

      <WinButton size="icon" title="查看更多" aria-label="查看更多">
        <MoreHorizontalRegular className="we:size-4" />
      </WinButton>
    </div>
  );
}
