import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type * as React from "react";

export interface WinInputProps extends React.ComponentProps<typeof Input> {
  /** 输入框前置图标（如搜索放大镜） */
  leadingIcon?: React.ReactNode;
  /** 输入框尾部自定义内容（如清除按钮、搜索图标） */
  trailingSlot?: React.ReactNode;
  /** 外层容器自定义类名 */
  wrapperClassName?: string;
}

/**
 * Win11 风格输入框（基于只读 shadcn Input 基础组件组合封装）：
 * 内置微立体边框、圆角填充与聚焦底部 2px 强调色下划线。
 */
export function WinInput({
  leadingIcon,
  trailingSlot,
  wrapperClassName,
  className,
  readOnly,
  ...props
}: WinInputProps) {
  return (
    <div
      className={cn(
        "we-control-elevation we:relative we:flex we:h-(--we-input-height) we:items-center we:gap-2 we:overflow-hidden we:rounded-we-control we:bg-we-control we:px-2.5 we:text-we-secondary we:transition-colors we:duration-150 we:hover:bg-we-control-hover",
        !readOnly &&
          "we:focus-within:bg-we-elevated we:focus-within:border-b-we-accent! we:focus-within:shadow-[inset_0_calc(-1*(var(--we-input-focus-line-width)-1px))_0_0_var(--we-accent)]",
        wrapperClassName
      )}
    >
      {leadingIcon && (
        <span className="we:flex we:shrink-0 we:items-center we:text-we-tertiary">
          {leadingIcon}
        </span>
      )}
      <Input
        readOnly={readOnly}
        className={cn(
          "we:h-full we:w-full we:border-0 we:bg-transparent we:px-0 we:py-0 we:text-[12.5px] we:text-we-primary we:shadow-none we:placeholder:text-we-tertiary we:focus-visible:border-0 we:focus-visible:ring-0 we:dark:bg-transparent we:md:text-[12.5px]",
          readOnly && "we:cursor-default",
          className
        )}
        {...props}
      />
      {trailingSlot && <span className="we:flex we:shrink-0 we:items-center">{trailingSlot}</span>}
    </div>
  );
}
