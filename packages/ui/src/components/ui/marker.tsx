import { cn } from "@/lib/utils";
import { type VariantProps, cva } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";

const markerVariants = cva(
  "we:group/marker we:relative we:flex we:min-h-4 we:w-full we:items-center we:gap-2 we:text-left we:text-sm we:text-muted-foreground we:[&_svg:not([class*=size-])]:size-4 we:[a]:underline we:[a]:underline-offset-3 we:[a]:hover:text-foreground",
  {
    variants: {
      variant: {
        default: "we:",
        separator:
          "we:before:mr-1 we:before:h-px we:before:min-w-0 we:before:flex-1 we:before:bg-border we:after:ml-1 we:after:h-px we:after:min-w-0 we:after:flex-1 we:after:bg-border",
        border: "we:border-b we:border-border we:pb-2",
      },
    },
  }
);

function Marker({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"div"> &
  VariantProps<typeof markerVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "div";

  return (
    <Comp
      data-slot="marker"
      data-variant={variant}
      className={cn(markerVariants({ variant, className }))}
      {...props}
    />
  );
}

function MarkerIcon({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="marker-icon"
      aria-hidden="true"
      className={cn("we:size-4 we:shrink-0 we:[&_svg:not([class*=size-])]:size-4", className)}
      {...props}
    />
  );
}

function MarkerContent({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="marker-content"
      className={cn(
        "we:min-w-0 we:wrap-break-word we:group-data-[variant=separator]/marker:flex-none we:group-data-[variant=separator]/marker:text-center we:*:[a]:underline we:*:[a]:underline-offset-3 we:*:[a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  );
}

export { Marker, MarkerIcon, MarkerContent, markerVariants };
