"use client";

import { cn } from "@/lib/utils";
import { type VariantProps, cva } from "class-variance-authority";
import type * as React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

function InputGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="input-group"
      role="group"
      className={cn(
        "we:group/input-group we:relative we:flex we:w-full we:items-center we:rounded-md we:border we:border-input we:shadow-xs we:transition-[color,box-shadow] we:outline-none we:dark:bg-input/30",
        "we:h-9 we:min-w-0 we:has-[>textarea]:h-auto",

        // Variants based on alignment.
        "we:has-[>[data-align=inline-start]]:[&>input]:pl-2",
        "we:has-[>[data-align=inline-end]]:[&>input]:pr-2",
        "we:has-[>[data-align=block-start]]:h-auto we:has-[>[data-align=block-start]]:flex-col we:has-[>[data-align=block-start]]:[&>input]:pb-3",
        "we:has-[>[data-align=block-end]]:h-auto we:has-[>[data-align=block-end]]:flex-col we:has-[>[data-align=block-end]]:[&>input]:pt-3",

        // Focus state.
        "we:has-[[data-slot=input-group-control]:focus-visible]:border-ring we:has-[[data-slot=input-group-control]:focus-visible]:ring-[3px] we:has-[[data-slot=input-group-control]:focus-visible]:ring-ring/50",

        // Error state.
        "we:has-[[data-slot][aria-invalid=true]]:border-destructive we:has-[[data-slot][aria-invalid=true]]:ring-destructive/20 we:dark:has-[[data-slot][aria-invalid=true]]:ring-destructive/40",

        className
      )}
      {...props}
    />
  );
}

const inputGroupAddonVariants = cva(
  "we:flex we:h-auto we:cursor-text we:items-center we:justify-center we:gap-2 we:py-1.5 we:text-sm we:font-medium we:text-muted-foreground we:select-none we:group-data-[disabled=true]/input-group:opacity-50 we:[&>kbd]:rounded-[calc(var(--radius)-5px)] we:[&>svg:not([class*=size-])]:size-4",
  {
    variants: {
      align: {
        "inline-start":
          "we:order-first we:pl-3 we:has-[>button]:ml-[-0.45rem] we:has-[>kbd]:ml-[-0.35rem]",
        "inline-end":
          "we:order-last we:pr-3 we:has-[>button]:mr-[-0.45rem] we:has-[>kbd]:mr-[-0.35rem]",
        "block-start":
          "we:order-first we:w-full we:justify-start we:px-3 we:pt-3 we:group-has-[>input]/input-group:pt-2.5 we:[.border-b]:pb-3",
        "block-end":
          "we:order-last we:w-full we:justify-start we:px-3 we:pb-3 we:group-has-[>input]/input-group:pb-2.5 we:[.border-t]:pt-3",
      },
    },
    defaultVariants: {
      align: "inline-start",
    },
  }
);

function InputGroupAddon({
  className,
  align = "inline-start",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof inputGroupAddonVariants>) {
  return (
    <div
      role="group"
      data-slot="input-group-addon"
      data-align={align}
      className={cn(inputGroupAddonVariants({ align }), className)}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("button")) {
          return;
        }
        e.currentTarget.parentElement?.querySelector("input")?.focus();
      }}
      {...props}
    />
  );
}

const inputGroupButtonVariants = cva("we:flex we:items-center we:gap-2 we:text-sm we:shadow-none", {
  variants: {
    size: {
      xs: "we:h-6 we:gap-1 we:rounded-[calc(var(--radius)-5px)] we:px-2 we:has-[>svg]:px-2 we:[&>svg:not([class*=size-])]:size-3.5",
      sm: "we:h-8 we:gap-1.5 we:rounded-md we:px-2.5 we:has-[>svg]:px-2.5",
      "icon-xs": "we:size-6 we:rounded-[calc(var(--radius)-5px)] we:p-0 we:has-[>svg]:p-0",
      "icon-sm": "we:size-8 we:p-0 we:has-[>svg]:p-0",
    },
  },
  defaultVariants: {
    size: "xs",
  },
});

function InputGroupButton({
  className,
  type = "button",
  variant = "ghost",
  size = "xs",
  ...props
}: Omit<React.ComponentProps<typeof Button>, "size"> &
  VariantProps<typeof inputGroupButtonVariants>) {
  return (
    <Button
      type={type}
      data-size={size}
      variant={variant}
      className={cn(inputGroupButtonVariants({ size }), className)}
      {...props}
    />
  );
}

function InputGroupText({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "we:flex we:items-center we:gap-2 we:text-sm we:text-muted-foreground we:[&_svg]:pointer-events-none we:[&_svg:not([class*=size-])]:size-4",
        className
      )}
      {...props}
    />
  );
}

function InputGroupInput({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <Input
      data-slot="input-group-control"
      className={cn(
        "we:flex-1 we:rounded-none we:border-0 we:bg-transparent we:shadow-none we:focus-visible:ring-0 we:dark:bg-transparent",
        className
      )}
      {...props}
    />
  );
}

function InputGroupTextarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <Textarea
      data-slot="input-group-control"
      className={cn(
        "we:flex-1 we:resize-none we:rounded-none we:border-0 we:bg-transparent we:py-3 we:shadow-none we:focus-visible:ring-0 we:dark:bg-transparent",
        className
      )}
      {...props}
    />
  );
}

export {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
  InputGroupInput,
  InputGroupTextarea,
};
