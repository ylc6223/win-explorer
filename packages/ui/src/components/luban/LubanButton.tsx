import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type * as React from "react";

export type LubanButtonVariant = "default" | "primary" | "outline" | "ghost" | "danger";
export type LubanButtonSize = "md" | "sm" | "icon" | "icon-sm";

const VARIANT_CLASSES: Record<LubanButtonVariant, string> = {
  /** 默认面板按钮（对齐 Figma 命令栏与工具条样式） */
  default:
    "le:border le:border-solid le:border-luban-divider le:bg-luban-panel le:text-luban-primary le:hover:bg-luban-hover le:hover:text-luban-primary le:active:bg-luban-active le:disabled:text-luban-icon-disabled le:disabled:bg-luban-panel le:disabled:border-luban-divider",
  /** 主强调按钮（#1058ee 蓝底白字） */
  primary:
    "le:border le:border-solid le:border-transparent le:bg-luban-accent le:font-medium le:text-luban-inverse le:hover:bg-luban-accent-hover le:hover:text-luban-inverse le:active:bg-luban-accent-active le:disabled:opacity-50",
  /** 描边白底按钮（弹窗取消、辅助操作） */
  outline:
    "le:border le:border-solid le:border-luban-divider le:bg-luban-content le:text-luban-primary le:hover:bg-luban-hover le:hover:text-luban-primary le:active:bg-luban-active le:disabled:text-luban-icon-disabled le:disabled:bg-luban-content",
  /** 幽灵图标/文字按钮 */
  ghost:
    "le:border-0 le:bg-transparent le:text-luban-primary le:hover:bg-luban-hover le:hover:text-luban-primary le:active:bg-luban-active le:disabled:text-luban-icon-disabled le:disabled:bg-transparent",
  /** 危险操作按钮 */
  danger:
    "le:border le:border-solid le:border-transparent le:bg-luban-danger le:font-medium le:text-luban-inverse le:hover:opacity-90 le:hover:text-luban-inverse le:active:opacity-80 le:disabled:opacity-50",
};

const SIZE_CLASSES: Record<LubanButtonSize, string> = {
  md: "le:h-[var(--luban-size-32)] le:gap-2 le:px-3 le:py-0 le:text-[12px] le:leading-4",
  sm: "le:h-7 le:gap-1.5 le:px-2.5 le:py-0 le:text-[12px] le:leading-4",
  icon: "le:size-[var(--luban-size-32)] le:p-0",
  "icon-sm": "le:size-7 le:p-0",
};

export interface LubanButtonProps
  extends Omit<React.ComponentProps<typeof Button>, "variant" | "size"> {
  variant?: LubanButtonVariant;
  size?: LubanButtonSize;
}

/**
 * LUBAN 风格按钮（组合 `@win-explorer/ui/shadcn` 的只读 Button 基础件）
 */
export function LubanButton({
  className,
  variant = "default",
  size = "md",
  type = "button",
  ...props
}: LubanButtonProps) {
  return (
    <Button
      type={type}
      variant="ghost"
      size="sm"
      className={cn(
        "le-focus-ring le:inline-flex le:shrink-0 le:cursor-pointer le:items-center le:justify-center le:rounded-luban-6 le:font-normal le:shadow-none le:transition-colors le:duration-150 le:disabled:pointer-events-none le:disabled:cursor-not-allowed le:disabled:opacity-100",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
      {...props}
    />
  );
}
