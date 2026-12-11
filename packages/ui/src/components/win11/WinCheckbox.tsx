import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";
import { Checkbox } from "../ui/checkbox";

export interface WinCheckboxProps extends ComponentProps<typeof Checkbox> {
  /** 控件尺寸：sm（14px，用于文件列表行/表头项目复选框），default（18px，通用表单复选框） */
  size?: "sm" | "default";
}

/**
 * Win11 风格复选框（基于只读基础组件 Checkbox 组合封装）。
 * 统一消费 Win11 强调色、描边与双层键盘焦点环令牌，支持浅/深色自动切换。
 */
export function WinCheckbox({ size = "default", className, ...props }: WinCheckboxProps) {
  return (
    <Checkbox
      data-size={size}
      className={cn(
        "we-focus-ring we:relative we:shadow-none we:transition-colors we:duration-100",
        "we:border-we-border-strong we:bg-we-control we:hover:bg-we-control-hover we:active:bg-we-control-active",
        "we:dark:bg-we-control we:dark:hover:bg-we-control-hover",
        "we:data-[state=checked]:border-we-accent we:data-[state=checked]:bg-we-accent we:data-[state=checked]:text-we-on-accent we:data-[state=checked]:hover:border-we-accent-hover we:data-[state=checked]:hover:bg-we-accent-hover",
        "we:dark:data-[state=checked]:border-we-accent we:dark:data-[state=checked]:bg-we-accent",
        "we:data-[state=indeterminate]:border-we-accent we:data-[state=indeterminate]:bg-we-accent we:data-[state=indeterminate]:text-we-on-accent we:data-[state=indeterminate]:hover:border-we-accent-hover we:data-[state=indeterminate]:hover:bg-we-accent-hover",
        "we:dark:data-[state=indeterminate]:border-we-accent we:dark:data-[state=indeterminate]:bg-we-accent",
        "we:data-[state=indeterminate]:[&_[data-slot=checkbox-indicator]>svg]:hidden we:data-[state=indeterminate]:after:pointer-events-none we:data-[state=indeterminate]:after:absolute we:data-[state=indeterminate]:after:top-1/2 we:data-[state=indeterminate]:after:left-1/2 we:data-[state=indeterminate]:after:h-[1.5px] we:data-[state=indeterminate]:after:-translate-x-1/2 we:data-[state=indeterminate]:after:-translate-y-1/2 we:data-[state=indeterminate]:after:rounded-full we:data-[state=indeterminate]:after:bg-current we:data-[state=indeterminate]:after:content-['']",
        "we:focus-visible:border-we-border-strong we:focus-visible:ring-0",
        size === "sm"
          ? "we:size-[14px] we:rounded-[3px] we:data-[state=indeterminate]:after:w-[6px] we:[&_[data-slot=checkbox-indicator]>svg]:size-2.5"
          : "we:size-[18px] we:rounded-we-control we:data-[state=indeterminate]:after:w-[8px] we:[&_[data-slot=checkbox-indicator]>svg]:size-3",
        className
      )}
      {...props}
    />
  );
}
