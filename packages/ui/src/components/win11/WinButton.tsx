import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { type VariantProps, cva } from "class-variance-authority";
import type * as React from "react";

const winButtonVariants = cva(
  "we-focus-ring we:rounded-we-control we:font-normal we:shadow-none we:transition-colors we:duration-150 we:focus-visible:ring-0 we:focus-visible:border-transparent we:disabled:opacity-100 we:disabled:cursor-default",
  {
    variants: {
      variant: {
        /** 幽灵按钮：命令栏、导航栏、工具条高频按钮 */
        subtle:
          "we:border-0 we:bg-transparent we:text-we-primary we:hover:bg-we-subtle-hover we:hover:text-we-primary we:active:bg-we-subtle-active we:dark:hover:bg-we-subtle-hover we:disabled:text-we-disabled",
        /** Win11 标准微立体按钮：弹窗取消、表单普通操作 */
        standard:
          "we-control-elevation we:bg-we-control we:text-we-primary we:hover:bg-we-control-hover we:hover:text-we-primary we:active:bg-we-control-active we:dark:hover:bg-we-control-hover we:disabled:text-we-disabled",
        /** Win11 强调色主按钮：弹窗确认、主要提交 */
        accent:
          "we:border-0 we:bg-we-accent we:font-medium we:text-we-on-accent we:hover:bg-we-accent-hover we:hover:text-we-on-accent we:active:opacity-90 we:disabled:bg-we-control-strong we:disabled:text-we-on-accent",
        /** 选中激活态按钮：视图切换、切换类工具按钮 */
        selected:
          "we:border-0 we:bg-we-item-selected we:text-we-accent we:hover:bg-we-item-selected-hover we:hover:text-we-accent we:dark:hover:bg-we-item-selected-hover",
      },
      size: {
        /** 命令栏/常规按钮（32px） */
        md: "we:h-(--we-button-height) we:gap-1.5 we:px-2.5 we:py-0 we:text-[12.5px] we:has-[>svg]:px-2.5",
        /** 紧凑按钮（28px） */
        sm: "we:h-[28px] we:gap-1 we:px-2 we:py-0 we:text-[12px] we:has-[>svg]:px-2",
        /** 命令栏纯图标按钮（32×32） */
        icon: "we:size-(--we-button-height) we:p-0 we:has-[>svg]:px-0",
        /** 导航栏图标按钮（30×30） */
        "icon-md": "we:h-[30px] we:w-[30px] we:p-0 we:has-[>svg]:px-0",
        /** 状态栏小图标按钮（24×22） */
        "icon-xs": "we:h-[22px] we:w-[24px] we:p-0 we:has-[>svg]:px-0",
      },
    },
    defaultVariants: {
      variant: "subtle",
      size: "md",
    },
  }
);

export interface WinButtonProps
  extends Omit<React.ComponentProps<typeof Button>, "variant" | "size">,
    VariantProps<typeof winButtonVariants> {}

/**
 * Win11 风格按钮（基于只读 shadcn Button 基础组件组合封装）
 */
export function WinButton({
  className,
  variant = "subtle",
  size = "md",
  type = "button",
  ...props
}: WinButtonProps) {
  return (
    <Button
      type={type}
      variant="ghost"
      size="sm"
      className={cn(winButtonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { winButtonVariants };
