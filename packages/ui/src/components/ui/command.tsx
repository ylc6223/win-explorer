import { cn } from "@/lib/utils";
import { Command as CommandPrimitive } from "cmdk";
import { SearchIcon } from "lucide-react";
import type * as React from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function Command({ className, ...props }: React.ComponentProps<typeof CommandPrimitive>) {
  return (
    <CommandPrimitive
      data-slot="command"
      className={cn(
        "we:flex we:h-full we:w-full we:flex-col we:overflow-hidden we:rounded-md we:bg-popover we:text-popover-foreground",
        className
      )}
      {...props}
    />
  );
}

function CommandDialog({
  title = "Command Palette",
  description = "Search for a command to run...",
  children,
  className,
  showCloseButton = true,
  ...props
}: React.ComponentProps<typeof Dialog> & {
  title?: string;
  description?: string;
  className?: string;
  showCloseButton?: boolean;
}) {
  return (
    <Dialog {...props}>
      <DialogHeader className="we:sr-only">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <DialogContent
        className={cn("we:overflow-hidden we:p-0", className)}
        showCloseButton={showCloseButton}
      >
        <Command className="we:**:data-[slot=command-input-wrapper]:h-12 we:[&_[cmdk-group-heading]]:px-2 we:[&_[cmdk-group-heading]]:font-medium we:[&_[cmdk-group-heading]]:text-muted-foreground we:[&_[cmdk-group]]:px-2 we:[&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 we:[&_[cmdk-input-wrapper]_svg]:h-5 we:[&_[cmdk-input-wrapper]_svg]:w-5 we:[&_[cmdk-input]]:h-12 we:[&_[cmdk-item]]:px-2 we:[&_[cmdk-item]]:py-3 we:[&_[cmdk-item]_svg]:h-5 we:[&_[cmdk-item]_svg]:w-5">
          {children}
        </Command>
      </DialogContent>
    </Dialog>
  );
}

function CommandInput({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Input>) {
  return (
    <div
      data-slot="command-input-wrapper"
      className="we:flex we:h-9 we:items-center we:gap-2 we:border-b we:px-3"
    >
      <SearchIcon className="we:size-4 we:shrink-0 we:opacity-50" />
      <CommandPrimitive.Input
        data-slot="command-input"
        className={cn(
          "we:flex we:h-10 we:w-full we:rounded-md we:bg-transparent we:py-3 we:text-sm we:outline-hidden we:placeholder:text-muted-foreground we:disabled:cursor-not-allowed we:disabled:opacity-50",
          className
        )}
        {...props}
      />
    </div>
  );
}

function CommandList({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.List>) {
  return (
    <CommandPrimitive.List
      data-slot="command-list"
      className={cn(
        "we:max-h-[300px] we:scroll-py-1 we:overflow-x-hidden we:overflow-y-auto",
        className
      )}
      {...props}
    />
  );
}

function CommandEmpty({ ...props }: React.ComponentProps<typeof CommandPrimitive.Empty>) {
  return (
    <CommandPrimitive.Empty
      data-slot="command-empty"
      className="we:py-6 we:text-center we:text-sm"
      {...props}
    />
  );
}

function CommandGroup({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Group>) {
  return (
    <CommandPrimitive.Group
      data-slot="command-group"
      className={cn(
        "we:overflow-hidden we:p-1 we:text-foreground we:[&_[cmdk-group-heading]]:px-2 we:[&_[cmdk-group-heading]]:py-1.5 we:[&_[cmdk-group-heading]]:text-xs we:[&_[cmdk-group-heading]]:font-medium we:[&_[cmdk-group-heading]]:text-muted-foreground",
        className
      )}
      {...props}
    />
  );
}

function CommandSeparator({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Separator>) {
  return (
    <CommandPrimitive.Separator
      data-slot="command-separator"
      className={cn("we:-mx-1 we:h-px we:bg-border", className)}
      {...props}
    />
  );
}

function CommandItem({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      data-slot="command-item"
      className={cn(
        "we:relative we:flex we:cursor-default we:items-center we:gap-2 we:rounded-sm we:px-2 we:py-1.5 we:text-sm we:outline-hidden we:select-none we:data-[disabled=true]:pointer-events-none we:data-[disabled=true]:opacity-50 we:data-[selected=true]:bg-accent we:data-[selected=true]:text-accent-foreground we:[&_svg]:pointer-events-none we:[&_svg]:shrink-0 we:[&_svg:not([class*=size-])]:size-4 we:[&_svg:not([class*=text-])]:text-muted-foreground",
        className
      )}
      {...props}
    />
  );
}

function CommandShortcut({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="command-shortcut"
      className={cn("we:ml-auto we:text-xs we:tracking-widest we:text-muted-foreground", className)}
      {...props}
    />
  );
}

export {
  Command,
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
  CommandSeparator,
};
