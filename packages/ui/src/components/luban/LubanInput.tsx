import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type * as React from "react";

export interface LubanInputProps extends React.ComponentProps<typeof Input> {
  /** 输入框前置插槽（如搜索图标与范围按钮） */
  leadingIcon?: React.ReactNode;
  /** 输入框尾部自定义插槽（如清除按钮） */
  trailingSlot?: React.ReactNode;
  /** 外层容器自定义类名 */
  wrapperClassName?: string;
  /** 校验出错态 */
  invalid?: boolean;
}

/**
 * LUBAN 风格输入框（对齐 Figma `Input / 搜索`：32px 高、8px 圆角、纯白底与 #dddddd 描边）
 */
export function LubanInput({
  leadingIcon,
  trailingSlot,
  wrapperClassName,
  className,
  invalid = false,
  disabled,
  readOnly,
  "aria-invalid": ariaInvalid,
  ...props
}: LubanInputProps) {
  const isInvalid = invalid || ariaInvalid === true || ariaInvalid === "true";

  return (
    <div
      data-slot="luban-input-wrapper"
      data-invalid={isInvalid ? "true" : undefined}
      data-disabled={disabled ? "true" : undefined}
      className={cn(
        "le:relative le:flex le:h-[var(--luban-size-32)] le:w-full le:items-center le:gap-2 le:overflow-hidden le:rounded-luban-8 le:border le:border-solid le:border-luban-divider le:bg-luban-content le:px-3 le:text-luban-primary le:transition-colors le:duration-150",
        !readOnly && !disabled && !isInvalid && "le:focus-within:border-luban-accent",
        isInvalid && "le:border-luban-danger",
        disabled && "le:bg-luban-panel le:text-luban-hint le:cursor-not-allowed",
        wrapperClassName
      )}
    >
      {leadingIcon && (
        <span className="le:flex le:shrink-0 le:items-center le:text-luban-secondary">
          {leadingIcon}
        </span>
      )}
      <Input
        disabled={disabled}
        readOnly={readOnly}
        aria-invalid={isInvalid || undefined}
        className={cn(
          "le:h-full le:w-full le:min-w-0 le:border-0 le:bg-transparent le:px-0 le:py-0 le:text-[12px] le:leading-4 le:text-luban-primary le:shadow-none le:outline-none le:placeholder:text-luban-hint le:focus-visible:border-0 le:focus-visible:ring-0 le:disabled:cursor-not-allowed le:disabled:opacity-100",
          readOnly && "le:cursor-default",
          className
        )}
        {...props}
      />
      {trailingSlot && <span className="le:flex le:shrink-0 le:items-center">{trailingSlot}</span>}
    </div>
  );
}
