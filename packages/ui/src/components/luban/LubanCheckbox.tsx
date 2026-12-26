import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import type * as React from "react";

export interface LubanCheckboxProps extends React.ComponentProps<typeof Checkbox> {}

/**
 * LUBAN 风格复选框（16×16、4px 圆角、选中态强调蓝底白勾）
 */
export function LubanCheckbox({ className, ...props }: LubanCheckboxProps) {
  return (
    <Checkbox
      data-slot="luban-checkbox"
      className={cn(
        "le-focus-ring le:size-4 le:shrink-0 le:cursor-pointer le:rounded-[4px] le:border le:border-solid le:border-luban-divider le:bg-luban-content le:text-luban-inverse le:shadow-none le:transition-colors le:duration-150 le:hover:border-luban-accent le:data-[state=checked]:border-luban-accent le:data-[state=checked]:bg-luban-accent le:data-[state=checked]:text-luban-inverse le:disabled:cursor-not-allowed le:disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}
