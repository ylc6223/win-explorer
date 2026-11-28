import { cn } from "@/lib/utils";
import { Switch as SwitchPrimitive } from "radix-ui";
import type * as React from "react";

function Switch({
  className,
  size = "default",
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root> & {
  size?: "sm" | "default";
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(
        "we:peer we:group/switch we:inline-flex we:shrink-0 we:items-center we:rounded-full we:border we:border-transparent we:shadow-xs we:transition-all we:outline-none we:focus-visible:border-ring we:focus-visible:ring-[3px] we:focus-visible:ring-ring/50 we:disabled:cursor-not-allowed we:disabled:opacity-50 we:data-[size=default]:h-[1.15rem] we:data-[size=default]:w-8 we:data-[size=sm]:h-3.5 we:data-[size=sm]:w-6 we:data-[state=checked]:bg-primary we:data-[state=unchecked]:bg-input we:dark:data-[state=unchecked]:bg-input/80",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          "we:pointer-events-none we:block we:rounded-full we:bg-background we:ring-0 we:transition-transform we:group-data-[size=default]/switch:size-4 we:group-data-[size=sm]/switch:size-3 we:data-[state=checked]:translate-x-[calc(100%-2px)] we:data-[state=unchecked]:translate-x-0 we:dark:data-[state=checked]:bg-primary-foreground we:dark:data-[state=unchecked]:bg-foreground"
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
