import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type * as React from "react";

export interface LubanSwitchProps extends React.ComponentProps<typeof Switch> {}

/**
 * LUBAN 风格开关（组合 `@win-explorer/ui/shadcn` 的只读 Switch 基础件）
 */
export function LubanSwitch({ className, size = "default", ...props }: LubanSwitchProps) {
  return (
    <Switch
      data-slot="luban-switch"
      size={size}
      className={cn(
        "le-focus-ring le:cursor-pointer le:border-0 le:shadow-none le:data-[state=checked]:bg-luban-accent le:data-[state=unchecked]:bg-luban-divider le:data-[size=default]:h-[18px] le:data-[size=default]:w-8 le:data-[size=sm]:h-4 le:data-[size=sm]:w-7 le:disabled:cursor-not-allowed le:disabled:opacity-50 le:[&_[data-slot=switch-thumb]]:bg-luban-content le:[&_[data-slot=switch-thumb]]:shadow-xs",
        className
      )}
      {...props}
    />
  );
}
