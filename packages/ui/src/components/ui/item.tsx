import { cn } from "@/lib/utils";
import { type VariantProps, cva } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";

import { Separator } from "@/components/ui/separator";

function ItemGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="list"
      data-slot="item-group"
      className={cn("we:group/item-group we:flex we:flex-col", className)}
      {...props}
    />
  );
}

function ItemSeparator({ className, ...props }: React.ComponentProps<typeof Separator>) {
  return (
    <Separator
      data-slot="item-separator"
      orientation="horizontal"
      className={cn("we:my-0", className)}
      {...props}
    />
  );
}

const itemVariants = cva(
  "we:group/item we:flex we:flex-wrap we:items-center we:rounded-md we:border we:border-transparent we:text-sm we:transition-colors we:duration-100 we:outline-none we:focus-visible:border-ring we:focus-visible:ring-[3px] we:focus-visible:ring-ring/50 we:[a]:transition-colors we:[a]:hover:bg-accent/50",
  {
    variants: {
      variant: {
        default: "we:bg-transparent",
        outline: "we:border-border",
        muted: "we:bg-muted/50",
      },
      size: {
        default: "we:gap-4 we:p-4",
        sm: "we:gap-2.5 we:px-4 we:py-3",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

function Item({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof itemVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div";
  return (
    <Comp
      data-slot="item"
      data-variant={variant}
      data-size={size}
      className={cn(itemVariants({ variant, size, className }))}
      {...props}
    />
  );
}

const itemMediaVariants = cva(
  "we:flex we:shrink-0 we:items-center we:justify-center we:gap-2 we:group-has-[[data-slot=item-description]]/item:translate-y-0.5 we:group-has-[[data-slot=item-description]]/item:self-start we:[&_svg]:pointer-events-none",
  {
    variants: {
      variant: {
        default: "we:bg-transparent",
        icon: "we:size-8 we:rounded-sm we:border we:bg-muted we:[&_svg:not([class*=size-])]:size-4",
        image:
          "we:size-10 we:overflow-hidden we:rounded-sm we:[&_img]:size-full we:[&_img]:object-cover",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function ItemMedia({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof itemMediaVariants>) {
  return (
    <div
      data-slot="item-media"
      data-variant={variant}
      className={cn(itemMediaVariants({ variant, className }))}
      {...props}
    />
  );
}

function ItemContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="item-content"
      className={cn(
        "we:flex we:flex-1 we:flex-col we:gap-1 we:[&+[data-slot=item-content]]:flex-none",
        className
      )}
      {...props}
    />
  );
}

function ItemTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="item-title"
      className={cn(
        "we:flex we:w-fit we:items-center we:gap-2 we:text-sm we:leading-snug we:font-medium",
        className
      )}
      {...props}
    />
  );
}

function ItemDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="item-description"
      className={cn(
        "we:line-clamp-2 we:text-sm we:leading-normal we:font-normal we:text-balance we:text-muted-foreground",
        "we:[&>a]:underline we:[&>a]:underline-offset-4 we:[&>a:hover]:text-primary",
        className
      )}
      {...props}
    />
  );
}

function ItemActions({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="item-actions"
      className={cn("we:flex we:items-center we:gap-2", className)}
      {...props}
    />
  );
}

function ItemHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="item-header"
      className={cn("we:flex we:basis-full we:items-center we:justify-between we:gap-2", className)}
      {...props}
    />
  );
}

function ItemFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="item-footer"
      className={cn("we:flex we:basis-full we:items-center we:justify-between we:gap-2", className)}
      {...props}
    />
  );
}

export {
  Item,
  ItemMedia,
  ItemContent,
  ItemActions,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
  ItemDescription,
  ItemHeader,
  ItemFooter,
};
