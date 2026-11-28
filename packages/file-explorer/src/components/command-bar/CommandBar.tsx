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
import { cn } from "@win-explorer/ui";
import type { ReactNode } from "react";

/**
 * 顶部命令栏（44px）：
 * 新建 | 剪切/复制/粘贴/重命名/删除 | 排序/查看 | 更多。
 * 注：P0-4 阶段仅呈现高保真 UI 壳层，具体下拉与命令派发将在 P1-3 接入。
 */
export function CommandBar() {
  return (
    <div className="we:flex we:h-[44px] we:items-center we:gap-1 we:border-t we:border-[var(--we-border-divider)] we:bg-[var(--we-bg-layer-alt)] we:px-2.5">
      <CommandButton icon={<AddCircleRegular className="we:size-4" />} label="新建" hasDropdown />
      <CommandDivider />
      <CommandButton icon={<CutRegular className="we:size-4" />} title="剪切" disabled />
      <CommandButton icon={<CopyRegular className="we:size-4" />} title="复制" disabled />
      <CommandButton icon={<ClipboardPasteRegular className="we:size-4" />} title="粘贴" disabled />
      <CommandButton icon={<RenameRegular className="we:size-4" />} title="重命名" disabled />
      <CommandButton icon={<DeleteRegular className="we:size-4" />} title="删除" disabled />
      <CommandDivider />
      <CommandButton icon={<ArrowSortRegular className="we:size-4" />} label="排序" hasDropdown />
      <CommandButton
        icon={<TextBulletListLtrRegular className="we:size-4" />}
        label="查看"
        hasDropdown
      />
      <CommandDivider />
      <CommandButton icon={<MoreHorizontalRegular className="we:size-4" />} title="查看更多" />
    </div>
  );
}

function CommandButton({
  icon,
  label,
  title,
  hasDropdown,
  disabled,
}: {
  icon: ReactNode;
  label?: string;
  title?: string;
  hasDropdown?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={title ?? label}
      aria-label={title ?? label}
      disabled={disabled}
      className={cn(
        "we:flex we:h-[32px] we:items-center we:gap-1.5 we:rounded-[var(--we-radius-control)] we:border-0 we:bg-transparent we:text-[12.5px] we:transition-colors we:duration-[var(--we-duration-fast)]",
        label ? "we:px-2.5" : "we:w-[32px] we:justify-center",
        disabled
          ? "we:cursor-default we:text-[var(--we-text-disabled)]"
          : "we:cursor-pointer we:text-[var(--we-text-primary)] hover:we:bg-[var(--we-subtle-hover)] active:we:bg-[var(--we-subtle-active)]"
      )}
    >
      {icon}
      {label && <span>{label}</span>}
      {hasDropdown && (
        <ChevronDownRegular className="we:size-3 we:text-[var(--we-text-secondary)]" />
      )}
    </button>
  );
}

function CommandDivider() {
  return <div className="we:mx-1 we:h-5 we:w-px we:bg-[var(--we-border-divider)]" />;
}
