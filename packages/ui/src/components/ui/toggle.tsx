"use client";

import { cn } from "@/lib/utils";
import { type VariantProps, cva } from "class-variance-authority";
import { Toggle as TogglePrimitive } from "radix-ui";
import type * as React from "react";

const toggleVariants = cva(
  "we:inline-flex we:items-center we:justify-center we:gap-2 we:rounded-md we:text-sm we:font-medium we:whitespace-nowrap we:transition-[color,box-shadow] we:outline-none we:hover:bg-muted we:hover:text-muted-foreground we:focus-visible:border-ring we:focus-visible:ring-[3px] we:focus-visible:ring-ring/50 we:disabled:pointer-events-none we:disabled:opacity-50 we:aria-invalid:border-destructive we:aria-invalid:ring-destructive/20 we:data-[state=on]:bg-accent we:data-[state=on]:text-accent-foreground we:dark:aria-invalid:ring-destructive/40 we:[&_svg]:pointer-events-none we:[&_svg]:shrink-0 we:[&_svg:not([class*=size-])]:size-4",
  {
    variants: {
      variant: {
        default: "we:bg-transparent",
        outline:
          "we:border we:border-input we:bg-transparent we:shadow-xs we:hover:bg-accent we:hover:text-accent-foreground",
      },
      size: {
        default: "we:h-9 we:min-w-9 we:px-2",
        sm: "we:h-8 we:min-w-8 we:px-1.5",
        lg: "we:h-10 we:min-w-10 we:px-2.5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

function Toggle({
  className,
  variant,
  size,
  ...props
}: React.ComponentProps<typeof TogglePrimitive.Root> & VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive.Root
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Toggle, toggleVariants };
