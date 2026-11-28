import { cn } from "@/lib/utils";
import { type VariantProps, cva } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";

const buttonVariants = cva(
  "we:inline-flex we:shrink-0 we:items-center we:justify-center we:gap-2 we:rounded-md we:text-sm we:font-medium we:whitespace-nowrap we:transition-all we:outline-none we:focus-visible:border-ring we:focus-visible:ring-[3px] we:focus-visible:ring-ring/50 we:disabled:pointer-events-none we:disabled:opacity-50 we:aria-invalid:border-destructive we:aria-invalid:ring-destructive/20 we:dark:aria-invalid:ring-destructive/40 we:[&_svg]:pointer-events-none we:[&_svg]:shrink-0 we:[&_svg:not([class*=size-])]:size-4",
  {
    variants: {
      variant: {
        default: "we:bg-primary we:text-primary-foreground we:hover:bg-primary/90",
        destructive:
          "we:bg-destructive we:text-white we:hover:bg-destructive/90 we:focus-visible:ring-destructive/20 we:dark:bg-destructive/60 we:dark:focus-visible:ring-destructive/40",
        outline:
          "we:border we:bg-background we:shadow-xs we:hover:bg-accent we:hover:text-accent-foreground we:dark:border-input we:dark:bg-input/30 we:dark:hover:bg-input/50",
        secondary: "we:bg-secondary we:text-secondary-foreground we:hover:bg-secondary/80",
        ghost: "we:hover:bg-accent we:hover:text-accent-foreground we:dark:hover:bg-accent/50",
        link: "we:text-primary we:underline-offset-4 we:hover:underline",
      },
      size: {
        default: "we:h-9 we:px-4 we:py-2 we:has-[>svg]:px-3",
        xs: "we:h-6 we:gap-1 we:rounded-md we:px-2 we:text-xs we:has-[>svg]:px-1.5 we:[&_svg:not([class*=size-])]:size-3",
        sm: "we:h-8 we:gap-1.5 we:rounded-md we:px-3 we:has-[>svg]:px-2.5",
        lg: "we:h-10 we:rounded-md we:px-6 we:has-[>svg]:px-4",
        icon: "we:size-9",
        "icon-xs": "we:size-6 we:rounded-md we:[&_svg:not([class*=size-])]:size-3",
        "icon-sm": "we:size-8",
        "icon-lg": "we:size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
