"use client";

import { cn } from "@/lib/utils";
import { CheckIcon } from "lucide-react";
import { Checkbox as CheckboxPrimitive } from "radix-ui";
import type * as React from "react";

function Checkbox({ className, ...props }: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "we:peer we:size-4 we:shrink-0 we:rounded-[4px] we:border we:border-input we:shadow-xs we:transition-shadow we:outline-none we:focus-visible:border-ring we:focus-visible:ring-[3px] we:focus-visible:ring-ring/50 we:disabled:cursor-not-allowed we:disabled:opacity-50 we:aria-invalid:border-destructive we:aria-invalid:ring-destructive/20 we:data-[state=checked]:border-primary we:data-[state=checked]:bg-primary we:data-[state=checked]:text-primary-foreground we:dark:bg-input/30 we:dark:aria-invalid:ring-destructive/40 we:dark:data-[state=checked]:bg-primary",
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="we:grid we:place-content-center we:text-current we:transition-none"
      >
        <CheckIcon className="we:size-3.5" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
