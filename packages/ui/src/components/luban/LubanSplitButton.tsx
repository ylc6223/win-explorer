import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type * as React from "react";
import { LubanIcon } from "../../icons/luban";

export interface LubanSplitButtonProps {
  /** 主操作内容（图标与文字） */
  children: React.ReactNode;
  /** 点击左侧主操作区回调 */
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  /** 点击右侧下拉箭头回调（当未提供 triggerSlot 时生效） */
  onDropdownClick?: React.MouseEventHandler<HTMLButtonElement>;
  /** 自定义下拉触发器插槽，便于与 `<LubanDropdownMenuTrigger asChild>` 组合 */
  triggerSlot?: React.ReactNode;
  /** 禁用整个分裂按钮 */
  disabled?: boolean;
  /** 下拉箭头无障碍标签 */
  dropdownAriaLabel?: string;
  /** 主按钮无障碍标签 */
  "aria-label"?: string;
  /** 外层容器自定义类名 */
  className?: string;
}

/**
 * LUBAN 风格分裂按钮（对齐 Figma `Button / 新建分裂按钮`：32px 高、6px 圆角、面板底色、竖分隔线）
 */
export function LubanSplitButton({
  children,
  onClick,
  onDropdownClick,
  triggerSlot,
  disabled = false,
  dropdownAriaLabel = "展开更多选项",
  "aria-label": ariaLabel,
  className,
}: LubanSplitButtonProps) {
  return (
    <div
      data-slot="luban-split-button"
      data-disabled={disabled ? "true" : undefined}
      className={cn(
        "le:inline-flex le:h-[var(--luban-size-32)] le:shrink-0 le:items-center le:overflow-hidden le:rounded-luban-6 le:border le:border-solid le:border-luban-divider le:bg-luban-panel le:text-luban-primary",
        disabled && "le:text-luban-icon-disabled",
        className
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={disabled}
        aria-label={ariaLabel}
        onClick={onClick}
        className="le-focus-ring le:flex le:h-full le:flex-1 le:cursor-pointer le:items-center le:justify-start le:gap-2 le:rounded-none le:border-0 le:bg-transparent le:px-3 le:py-0 le:text-[12px] le:leading-4 le:font-normal le:text-inherit le:shadow-none le:hover:bg-luban-hover le:hover:text-inherit le:active:bg-luban-active le:disabled:pointer-events-none le:disabled:opacity-100"
      >
        {children}
      </Button>
      <span aria-hidden="true" className="le:h-4 le:w-px le:shrink-0 le:bg-luban-divider" />
      {triggerSlot ?? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled}
          aria-label={dropdownAriaLabel}
          onClick={onDropdownClick}
          className="le-focus-ring le:flex le:h-full le:w-[39px] le:shrink-0 le:cursor-pointer le:items-center le:justify-center le:rounded-none le:border-0 le:bg-transparent le:p-0 le:text-inherit le:shadow-none le:hover:bg-luban-hover le:hover:text-inherit le:active:bg-luban-active le:disabled:pointer-events-none le:disabled:opacity-100"
        >
          <LubanIcon name="dropdown-chevron" size={16} />
        </Button>
      )}
    </div>
  );
}
