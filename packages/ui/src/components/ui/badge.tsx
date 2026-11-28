import { cn } from "@/lib/utils";
import { type VariantProps, cva } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";

const badgeVariants = cva(
  "we:inline-flex we:w-fit we:shrink-0 we:items-center we:justify-center we:gap-1 we:overflow-hidden we:rounded-full we:border we:border-transparent we:px-2 we:py-0.5 we:text-xs we:font-medium we:whitespace-nowrap we:transition-[color,box-shadow] we:focus-visible:border-ring we:focus-visible:ring-[3px] we:focus-visible:ring-ring/50 we:aria-invalid:border-destructive we:aria-invalid:ring-destructive/20 we:dark:aria-invalid:ring-destructive/40 we:[&>svg]:pointer-events-none we:[&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "we:bg-primary we:text-primary-foreground we:[a&]:hover:bg-primary/90",
        secondary: "we:bg-secondary we:text-secondary-foreground we:[a&]:hover:bg-secondary/90",
        destructive:
          "we:bg-destructive we:text-white we:focus-visible:ring-destructive/20 we:dark:bg-destructive/60 we:dark:focus-visible:ring-destructive/40 we:[a&]:hover:bg-destructive/90",
        outline:
          "we:border-border we:text-foreground we:[a&]:hover:bg-accent we:[a&]:hover:text-accent-foreground",
        ghost: "we:[a&]:hover:bg-accent we:[a&]:hover:text-accent-foreground",
        link: "we:text-primary we:underline-offset-4 we:[a&]:hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span";

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
