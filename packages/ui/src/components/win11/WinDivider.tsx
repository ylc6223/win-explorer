import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import type * as React from "react";

export type WinDividerProps = React.ComponentProps<typeof Separator>;

/**
 * Win11 风格细分割线（基于只读 shadcn Separator 基础组件组合封装）
 */
export function WinDivider({ orientation = "horizontal", className, ...props }: WinDividerProps) {
  return (
    <Separator
      orientation={orientation}
      className={cn(
        "we:bg-we-border-divider",
        orientation === "vertical" ? "we:mx-1 we:h-5" : "we:my-1.5",
        className
      )}
      {...props}
    />
  );
}
