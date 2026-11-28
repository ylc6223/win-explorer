"use client";

import { cn } from "@/lib/utils";
import { CheckIcon, ChevronRightIcon, CircleIcon } from "lucide-react";
import { Menubar as MenubarPrimitive } from "radix-ui";
import type * as React from "react";

function Menubar({ className, ...props }: React.ComponentProps<typeof MenubarPrimitive.Root>) {
  return (
    <MenubarPrimitive.Root
      data-slot="menubar"
      className={cn(
        "we:flex we:h-9 we:items-center we:gap-1 we:rounded-md we:border we:bg-background we:p-1 we:shadow-xs",
        className
      )}
      {...props}
    />
  );
}

function MenubarMenu({ ...props }: React.ComponentProps<typeof MenubarPrimitive.Menu>) {
  return <MenubarPrimitive.Menu data-slot="menubar-menu" {...props} />;
}

function MenubarGroup({ ...props }: React.ComponentProps<typeof MenubarPrimitive.Group>) {
  return <MenubarPrimitive.Group data-slot="menubar-group" {...props} />;
}

function MenubarPortal({ ...props }: React.ComponentProps<typeof MenubarPrimitive.Portal>) {
  return <MenubarPrimitive.Portal data-slot="menubar-portal" {...props} />;
}

function MenubarRadioGroup({ ...props }: React.ComponentProps<typeof MenubarPrimitive.RadioGroup>) {
  return <MenubarPrimitive.RadioGroup data-slot="menubar-radio-group" {...props} />;
}

function MenubarTrigger({
  className,
  ...props
}: React.ComponentProps<typeof MenubarPrimitive.Trigger>) {
  return (
    <MenubarPrimitive.Trigger
      data-slot="menubar-trigger"
      className={cn(
        "we:flex we:items-center we:rounded-sm we:px-2 we:py-1 we:text-sm we:font-medium we:outline-hidden we:select-none we:focus:bg-accent we:focus:text-accent-foreground we:data-[state=open]:bg-accent we:data-[state=open]:text-accent-foreground",
        className
      )}
      {...props}
    />
  );
}

function MenubarContent({
  className,
  align = "start",
  alignOffset = -4,
  sideOffset = 8,
  ...props
}: React.ComponentProps<typeof MenubarPrimitive.Content>) {
  return (
    <MenubarPortal>
      <MenubarPrimitive.Content
        data-slot="menubar-content"
        align={align}
        alignOffset={alignOffset}
        sideOffset={sideOffset}
        className={cn(
          "we:z-50 we:min-w-[12rem] we:origin-(--radix-menubar-content-transform-origin) we:overflow-hidden we:rounded-md we:border we:bg-popover we:p-1 we:text-popover-foreground we:shadow-md we:data-[side=bottom]:slide-in-from-top-2 we:data-[side=left]:slide-in-from-right-2 we:data-[side=right]:slide-in-from-left-2 we:data-[side=top]:slide-in-from-bottom-2 we:data-[state=closed]:fade-out-0 we:data-[state=closed]:zoom-out-95 we:data-[state=open]:animate-in we:data-[state=open]:fade-in-0 we:data-[state=open]:zoom-in-95",
          className
        )}
        {...props}
      />
    </MenubarPortal>
  );
}

function MenubarItem({
  className,
  inset,
  variant = "default",
  ...props
}: React.ComponentProps<typeof MenubarPrimitive.Item> & {
  inset?: boolean;
  variant?: "default" | "destructive";
}) {
  return (
    <MenubarPrimitive.Item
      data-slot="menubar-item"
      data-inset={inset}
      data-variant={variant}
      className={cn(
        "we:relative we:flex we:cursor-default we:items-center we:gap-2 we:rounded-sm we:px-2 we:py-1.5 we:text-sm we:outline-hidden we:select-none we:focus:bg-accent we:focus:text-accent-foreground we:data-[disabled]:pointer-events-none we:data-[disabled]:opacity-50 we:data-[inset]:pl-8 we:data-[variant=destructive]:text-destructive we:data-[variant=destructive]:focus:bg-destructive/10 we:data-[variant=destructive]:focus:text-destructive we:dark:data-[variant=destructive]:focus:bg-destructive/20 we:[&_svg]:pointer-events-none we:[&_svg]:shrink-0 we:[&_svg:not([class*=size-])]:size-4 we:[&_svg:not([class*=text-])]:text-muted-foreground we:data-[variant=destructive]:*:[svg]:text-destructive!",
        className
      )}
      {...props}
    />
  );
}

function MenubarCheckboxItem({
  className,
  children,
  checked,
  ...props
}: React.ComponentProps<typeof MenubarPrimitive.CheckboxItem>) {
  return (
    <MenubarPrimitive.CheckboxItem
      data-slot="menubar-checkbox-item"
      className={cn(
        "we:relative we:flex we:cursor-default we:items-center we:gap-2 we:rounded-xs we:py-1.5 we:pr-2 we:pl-8 we:text-sm we:outline-hidden we:select-none we:focus:bg-accent we:focus:text-accent-foreground we:data-[disabled]:pointer-events-none we:data-[disabled]:opacity-50 we:[&_svg]:pointer-events-none we:[&_svg]:shrink-0 we:[&_svg:not([class*=size-])]:size-4",
        className
      )}
      checked={checked}
      {...props}
    >
      <span className="we:pointer-events-none we:absolute we:left-2 we:flex we:size-3.5 we:items-center we:justify-center">
        <MenubarPrimitive.ItemIndicator>
          <CheckIcon className="we:size-4" />
        </MenubarPrimitive.ItemIndicator>
      </span>
      {children}
    </MenubarPrimitive.CheckboxItem>
  );
}

function MenubarRadioItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof MenubarPrimitive.RadioItem>) {
  return (
    <MenubarPrimitive.RadioItem
      data-slot="menubar-radio-item"
      className={cn(
        "we:relative we:flex we:cursor-default we:items-center we:gap-2 we:rounded-xs we:py-1.5 we:pr-2 we:pl-8 we:text-sm we:outline-hidden we:select-none we:focus:bg-accent we:focus:text-accent-foreground we:data-[disabled]:pointer-events-none we:data-[disabled]:opacity-50 we:[&_svg]:pointer-events-none we:[&_svg]:shrink-0 we:[&_svg:not([class*=size-])]:size-4",
        className
      )}
      {...props}
    >
      <span className="we:pointer-events-none we:absolute we:left-2 we:flex we:size-3.5 we:items-center we:justify-center">
        <MenubarPrimitive.ItemIndicator>
          <CircleIcon className="we:size-2 we:fill-current" />
        </MenubarPrimitive.ItemIndicator>
      </span>
      {children}
    </MenubarPrimitive.RadioItem>
  );
}

function MenubarLabel({
  className,
  inset,
  ...props
}: React.ComponentProps<typeof MenubarPrimitive.Label> & {
  inset?: boolean;
}) {
  return (
    <MenubarPrimitive.Label
      data-slot="menubar-label"
      data-inset={inset}
      className={cn("we:px-2 we:py-1.5 we:text-sm we:font-medium we:data-[inset]:pl-8", className)}
      {...props}
    />
  );
}

function MenubarSeparator({
  className,
  ...props
}: React.ComponentProps<typeof MenubarPrimitive.Separator>) {
  return (
    <MenubarPrimitive.Separator
      data-slot="menubar-separator"
      className={cn("we:-mx-1 we:my-1 we:h-px we:bg-border", className)}
      {...props}
    />
  );
}

function MenubarShortcut({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="menubar-shortcut"
      className={cn("we:ml-auto we:text-xs we:tracking-widest we:text-muted-foreground", className)}
      {...props}
    />
  );
}

function MenubarSub({ ...props }: React.ComponentProps<typeof MenubarPrimitive.Sub>) {
  return <MenubarPrimitive.Sub data-slot="menubar-sub" {...props} />;
}

function MenubarSubTrigger({
  className,
  inset,
  children,
  ...props
}: React.ComponentProps<typeof MenubarPrimitive.SubTrigger> & {
  inset?: boolean;
}) {
  return (
    <MenubarPrimitive.SubTrigger
      data-slot="menubar-sub-trigger"
      data-inset={inset}
      className={cn(
        "we:flex we:cursor-default we:items-center we:rounded-sm we:px-2 we:py-1.5 we:text-sm we:outline-none we:select-none we:focus:bg-accent we:focus:text-accent-foreground we:data-[inset]:pl-8 we:data-[state=open]:bg-accent we:data-[state=open]:text-accent-foreground",
        className
      )}
      {...props}
    >
      {children}
      <ChevronRightIcon className="we:ml-auto we:h-4 we:w-4" />
    </MenubarPrimitive.SubTrigger>
  );
}

function MenubarSubContent({
  className,
  ...props
}: React.ComponentProps<typeof MenubarPrimitive.SubContent>) {
  return (
    <MenubarPrimitive.SubContent
      data-slot="menubar-sub-content"
      className={cn(
        "we:z-50 we:min-w-[8rem] we:origin-(--radix-menubar-content-transform-origin) we:overflow-hidden we:rounded-md we:border we:bg-popover we:p-1 we:text-popover-foreground we:shadow-lg we:data-[side=bottom]:slide-in-from-top-2 we:data-[side=left]:slide-in-from-right-2 we:data-[side=right]:slide-in-from-left-2 we:data-[side=top]:slide-in-from-bottom-2 we:data-[state=closed]:animate-out we:data-[state=closed]:fade-out-0 we:data-[state=closed]:zoom-out-95 we:data-[state=open]:animate-in we:data-[state=open]:fade-in-0 we:data-[state=open]:zoom-in-95",
        className
      )}
      {...props}
    />
  );
}

export {
  Menubar,
  MenubarPortal,
  MenubarMenu,
  MenubarTrigger,
  MenubarContent,
  MenubarGroup,
  MenubarSeparator,
  MenubarLabel,
  MenubarItem,
  MenubarShortcut,
  MenubarCheckboxItem,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSub,
  MenubarSubTrigger,
  MenubarSubContent,
};
