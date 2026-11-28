"use client";

import { cn } from "@/lib/utils";
import { CheckIcon, ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import { Select as SelectPrimitive } from "radix-ui";
import type * as React from "react";

function Select({ ...props }: React.ComponentProps<typeof SelectPrimitive.Root>) {
  return <SelectPrimitive.Root data-slot="select" {...props} />;
}

function SelectGroup({ ...props }: React.ComponentProps<typeof SelectPrimitive.Group>) {
  return <SelectPrimitive.Group data-slot="select-group" {...props} />;
}

function SelectValue({ ...props }: React.ComponentProps<typeof SelectPrimitive.Value>) {
  return <SelectPrimitive.Value data-slot="select-value" {...props} />;
}

function SelectTrigger({
  className,
  size = "default",
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Trigger> & {
  size?: "sm" | "default";
}) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      data-size={size}
      className={cn(
        "we:flex we:w-fit we:items-center we:justify-between we:gap-2 we:rounded-md we:border we:border-input we:bg-transparent we:px-3 we:py-2 we:text-sm we:whitespace-nowrap we:shadow-xs we:transition-[color,box-shadow] we:outline-none we:focus-visible:border-ring we:focus-visible:ring-[3px] we:focus-visible:ring-ring/50 we:disabled:cursor-not-allowed we:disabled:opacity-50 we:aria-invalid:border-destructive we:aria-invalid:ring-destructive/20 we:data-[placeholder]:text-muted-foreground we:data-[size=default]:h-9 we:data-[size=sm]:h-8 we:*:data-[slot=select-value]:line-clamp-1 we:*:data-[slot=select-value]:flex we:*:data-[slot=select-value]:items-center we:*:data-[slot=select-value]:gap-2 we:dark:bg-input/30 we:dark:hover:bg-input/50 we:dark:aria-invalid:ring-destructive/40 we:[&_svg]:pointer-events-none we:[&_svg]:shrink-0 we:[&_svg:not([class*=size-])]:size-4 we:[&_svg:not([class*=text-])]:text-muted-foreground",
        className
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDownIcon className="we:size-4 we:opacity-50" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

function SelectContent({
  className,
  children,
  position = "item-aligned",
  align = "center",
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Content>) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        data-slot="select-content"
        className={cn(
          "we:relative we:z-50 we:max-h-(--radix-select-content-available-height) we:min-w-[8rem] we:origin-(--radix-select-content-transform-origin) we:overflow-x-hidden we:overflow-y-auto we:rounded-md we:border we:bg-popover we:text-popover-foreground we:shadow-md we:data-[side=bottom]:slide-in-from-top-2 we:data-[side=left]:slide-in-from-right-2 we:data-[side=right]:slide-in-from-left-2 we:data-[side=top]:slide-in-from-bottom-2 we:data-[state=closed]:animate-out we:data-[state=closed]:fade-out-0 we:data-[state=closed]:zoom-out-95 we:data-[state=open]:animate-in we:data-[state=open]:fade-in-0 we:data-[state=open]:zoom-in-95",
          position === "popper" &&
            "we:data-[side=bottom]:translate-y-1 we:data-[side=left]:-translate-x-1 we:data-[side=right]:translate-x-1 we:data-[side=top]:-translate-y-1",
          className
        )}
        position={position}
        align={align}
        {...props}
      >
        <SelectScrollUpButton />
        <SelectPrimitive.Viewport
          className={cn(
            "we:p-1",
            position === "popper" &&
              "we:h-[var(--radix-select-trigger-height)] we:w-full we:min-w-[var(--radix-select-trigger-width)] we:scroll-my-1"
          )}
        >
          {children}
        </SelectPrimitive.Viewport>
        <SelectScrollDownButton />
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

function SelectLabel({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.Label>) {
  return (
    <SelectPrimitive.Label
      data-slot="select-label"
      className={cn("we:px-2 we:py-1.5 we:text-xs we:text-muted-foreground", className)}
      {...props}
    />
  );
}

function SelectItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "we:relative we:flex we:w-full we:cursor-default we:items-center we:gap-2 we:rounded-sm we:py-1.5 we:pr-8 we:pl-2 we:text-sm we:outline-hidden we:select-none we:focus:bg-accent we:focus:text-accent-foreground we:data-[disabled]:pointer-events-none we:data-[disabled]:opacity-50 we:[&_svg]:pointer-events-none we:[&_svg]:shrink-0 we:[&_svg:not([class*=size-])]:size-4 we:[&_svg:not([class*=text-])]:text-muted-foreground we:*:[span]:last:flex we:*:[span]:last:items-center we:*:[span]:last:gap-2",
        className
      )}
      {...props}
    >
      <span
        data-slot="select-item-indicator"
        className="we:absolute we:right-2 we:flex we:size-3.5 we:items-center we:justify-center"
      >
        <SelectPrimitive.ItemIndicator>
          <CheckIcon className="we:size-4" />
        </SelectPrimitive.ItemIndicator>
      </span>
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}

function SelectSeparator({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Separator>) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      className={cn("we:pointer-events-none we:-mx-1 we:my-1 we:h-px we:bg-border", className)}
      {...props}
    />
  );
}

function SelectScrollUpButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpButton>) {
  return (
    <SelectPrimitive.ScrollUpButton
      data-slot="select-scroll-up-button"
      className={cn(
        "we:flex we:cursor-default we:items-center we:justify-center we:py-1",
        className
      )}
      {...props}
    >
      <ChevronUpIcon className="we:size-4" />
    </SelectPrimitive.ScrollUpButton>
  );
}

function SelectScrollDownButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownButton>) {
  return (
    <SelectPrimitive.ScrollDownButton
      data-slot="select-scroll-down-button"
      className={cn(
        "we:flex we:cursor-default we:items-center we:justify-center we:py-1",
        className
      )}
      {...props}
    >
      <ChevronDownIcon className="we:size-4" />
    </SelectPrimitive.ScrollDownButton>
  );
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
};
