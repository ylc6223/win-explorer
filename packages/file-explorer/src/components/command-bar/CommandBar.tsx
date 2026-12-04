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

const labelButton = "we:h-full we:w-(--we-explorer-command-label-width)";
const iconButton = "we:h-full we:w-(--we-explorer-command-icon-width)";
const commandDivider =
  "we:mx-0 we:data-[orientation=vertical]:h-(--we-explorer-command-divider-height) we:data-[orientation=vertical]:w-(--we-explorer-command-divider-width)";

/**
 * 顶部命令栏：
 * 新建 | 剪切/复制/粘贴/重命名/删除 | 排序/查看 | 更多。
 * 注：P0-4 阶段仅呈现高保真 UI 壳层，具体下拉与命令派发将在 P1-3 接入。
 */
export function CommandBar() {
  return (
    <div className="we:flex we:h-(--we-explorer-command-height) we:items-center we:gap-(--we-explorer-command-button-gap) we:bg-we-layer-alt we:px-(--we-explorer-command-inset)">
      <WinButton size="md" title="新建" className={labelButton}>
        <AddCircleRegular className="we:size-4" />
        <span>新建</span>
        <ChevronDownRegular className="we:size-3 we:text-we-secondary" />
      </WinButton>

      <WinButton size="icon" title="剪切" aria-label="剪切" className={iconButton} disabled>
        <CutRegular className="we:size-4" />
      </WinButton>
      <WinButton size="icon" title="复制" aria-label="复制" className={iconButton} disabled>
        <CopyRegular className="we:size-4" />
      </WinButton>
      <WinButton size="icon" title="粘贴" aria-label="粘贴" className={iconButton} disabled>
        <ClipboardPasteRegular className="we:size-4" />
      </WinButton>
      <WinButton size="icon" title="重命名" aria-label="重命名" className={iconButton} disabled>
        <RenameRegular className="we:size-4" />
      </WinButton>
      <WinButton size="icon" title="删除" aria-label="删除" className={iconButton} disabled>
        <DeleteRegular className="we:size-4" />
      </WinButton>

      <WinDivider orientation="vertical" className={commandDivider} />

      <WinButton size="md" title="排序" className={labelButton}>
        <ArrowSortRegular className="we:size-4" />
        <span>排序</span>
        <ChevronDownRegular className="we:size-3 we:text-we-secondary" />
      </WinButton>
      <WinButton size="md" title="查看" className={labelButton}>
        <TextBulletListLtrRegular className="we:size-4" />
        <span>查看</span>
        <ChevronDownRegular className="we:size-3 we:text-we-secondary" />
      </WinButton>

      <WinDivider orientation="vertical" className={commandDivider} />

      <WinButton
        size="icon"
        title="查看更多"
        aria-label="查看更多"
        className="we:h-full we:w-(--we-explorer-command-overflow-width)"
      >
        <MoreHorizontalRegular className="we:size-4" />
      </WinButton>
    </div>
  );
}
