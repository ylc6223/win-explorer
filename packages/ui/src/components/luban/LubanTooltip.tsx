import { Tooltip, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import type * as React from "react";
import { useLubanPortalContext } from "./LubanPortalContext";

export const LubanTooltipProvider = TooltipProvider;
export const LubanTooltip = Tooltip;
export const LubanTooltipTrigger = TooltipTrigger;

export interface LubanTooltipContentProps
  extends React.ComponentProps<typeof TooltipPrimitive.Content> {
  /** 显式覆盖 Portal 挂载容器；省略时自动读取 `LubanPortalProvider` */
  portalContainer?: HTMLElement | null;
}

/**
 * LUBAN 风格文字提示浮层（挂载到 `.le-root` 作用域内以继承 `--luban-*` 变量）
 */
export function LubanTooltipContent({
  className,
  sideOffset = 6,
  children,
  portalContainer,
  ...props
}: LubanTooltipContentProps) {
  const { container: defaultContainer, theme } = useLubanPortalContext();
  const container = portalContainer !== undefined ? portalContainer : defaultContainer;

  return (
    <TooltipPrimitive.Portal container={container ?? undefined}>
      <TooltipPrimitive.Content
        data-slot="luban-tooltip-content"
        data-theme={theme}
        sideOffset={sideOffset}
        className={cn(
          "le-root le:z-50 le:max-w-[280px] le:rounded-luban-6 le:bg-luban-primary le:px-2.5 le:py-1.5 le:text-[12px] le:leading-4 le:text-luban-inverse le:shadow-luban-popup",
          className
        )}
        {...props}
      >
        {children}
        <TooltipPrimitive.Arrow className="le:fill-luban-primary" />
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  );
}
