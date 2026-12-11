import { cn } from "@/lib/utils";
import { type ComponentProps, type KeyboardEvent, type MouseEvent, useState } from "react";
import type { Checkbox } from "../ui/checkbox";

export interface WinCheckboxProps extends ComponentProps<typeof Checkbox> {
  /** 控件尺寸：sm（14px，用于文件列表行/表头项目复选框），default（18px，通用表单复选框） */
  size?: "sm" | "default";
}

/**
 * Win11 风格复选框：
 * 采用无 Radix Presence 挂载检测的轻量无障碍实现（保留与基础 Checkbox 一致的 Props、ARIA 与 data-state 契约），
 * 避免文件列表大批量框选进出时触发连续 getComputedStyle 样式重算。
 */
export function WinCheckbox({
  size = "default",
  className,
  checked,
  defaultChecked = false,
  onCheckedChange,
  onClick,
  onKeyDown,
  disabled,
  asChild: _asChild,
  required: _required,
  ...props
}: WinCheckboxProps) {
  const [uncontrolledChecked, setUncontrolledChecked] = useState<boolean | "indeterminate">(
    defaultChecked
  );
  const isControlled = checked !== undefined;
  const resolvedChecked = isControlled ? checked : uncontrolledChecked;

  const state =
    resolvedChecked === "indeterminate"
      ? "indeterminate"
      : resolvedChecked
        ? "checked"
        : "unchecked";
  const ariaChecked = resolvedChecked === "indeterminate" ? "mixed" : Boolean(resolvedChecked);

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || disabled) return;
    const nextChecked = resolvedChecked === "indeterminate" ? true : !resolvedChecked;
    if (!isControlled) {
      setUncontrolledChecked(nextChecked);
    }
    onCheckedChange?.(nextChecked);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    onKeyDown?.(event);
    // 对齐 WAI-ARIA checkbox 约定：空格切换，回车不触发勾选
    if (event.key === "Enter") {
      event.preventDefault();
    }
  };

  return (
    <button
      type="button"
      // biome-ignore lint/a11y/useSemanticElements: 与基础 Radix Checkbox 保持一致的 button[role="checkbox"] 契约，支持三态 aria-checked="mixed" 与无样式抖动的高频列表切换。
      role="checkbox"
      aria-checked={ariaChecked}
      data-slot="checkbox"
      data-state={state}
      data-size={size}
      disabled={disabled}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={cn(
        "we-focus-ring we:relative we:inline-flex we:shrink-0 we:items-center we:justify-center we:border we:p-0 we:shadow-none we:outline-none we:disabled:cursor-not-allowed we:disabled:opacity-50",
        "we:border-we-border-strong we:bg-we-control we:hover:bg-we-control-hover we:active:bg-we-control-active",
        "we:dark:bg-we-control we:dark:hover:bg-we-control-hover",
        "we:data-[state=checked]:border-we-accent we:data-[state=checked]:bg-we-accent we:data-[state=checked]:text-we-on-accent we:data-[state=checked]:hover:border-we-accent-hover we:data-[state=checked]:hover:bg-we-accent-hover",
        "we:dark:data-[state=checked]:border-we-accent we:dark:data-[state=checked]:bg-we-accent",
        "we:data-[state=indeterminate]:border-we-accent we:data-[state=indeterminate]:bg-we-accent we:data-[state=indeterminate]:text-we-on-accent we:data-[state=indeterminate]:hover:border-we-accent-hover we:data-[state=indeterminate]:hover:bg-we-accent-hover",
        "we:dark:data-[state=indeterminate]:border-we-accent we:dark:data-[state=indeterminate]:bg-we-accent",
        "we:data-[state=indeterminate]:after:pointer-events-none we:data-[state=indeterminate]:after:absolute we:data-[state=indeterminate]:after:top-1/2 we:data-[state=indeterminate]:after:left-1/2 we:data-[state=indeterminate]:after:h-[1.5px] we:data-[state=indeterminate]:after:-translate-x-1/2 we:data-[state=indeterminate]:after:-translate-y-1/2 we:data-[state=indeterminate]:after:rounded-full we:data-[state=indeterminate]:after:bg-current we:data-[state=indeterminate]:after:content-['']",
        "we:focus-visible:border-we-border-strong we:focus-visible:ring-0",
        size === "sm"
          ? "we:size-[14px] we:rounded-[3px] we:data-[state=indeterminate]:after:w-[6px]"
          : "we:size-[18px] we:rounded-we-control we:transition-colors we:duration-100 we:data-[state=indeterminate]:after:w-[8px]",
        className
      )}
      {...props}
    >
      {state === "checked" && (
        <span
          data-slot="checkbox-indicator"
          className="we:pointer-events-none we:grid we:place-content-center we:text-current"
        >
          <svg
            viewBox="0 0 12 12"
            fill="none"
            aria-hidden="true"
            className={size === "sm" ? "we:size-2.5" : "we:size-3"}
          >
            <path
              d="M2.5 6.2L5 8.7L9.5 3.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      )}
    </button>
  );
}
