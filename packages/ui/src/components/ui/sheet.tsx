"use client";

import { cn } from "@/lib/utils";
import { XIcon } from "lucide-react";
import { Dialog as SheetPrimitive } from "radix-ui";
import type * as React from "react";

function Sheet({ ...props }: React.ComponentProps<typeof SheetPrimitive.Root>) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />;
}

function SheetTrigger({ ...props }: React.ComponentProps<typeof SheetPrimitive.Trigger>) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

function SheetClose({ ...props }: React.ComponentProps<typeof SheetPrimitive.Close>) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />;
}

function SheetPortal({ ...props }: React.ComponentProps<typeof SheetPrimitive.Portal>) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />;
}

function SheetOverlay({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Overlay>) {
  return (
    <SheetPrimitive.Overlay
      data-slot="sheet-overlay"
      className={cn(
        "we:fixed we:inset-0 we:z-50 we:bg-black/50 we:data-[state=closed]:animate-out we:data-[state=closed]:fade-out-0 we:data-[state=open]:animate-in we:data-[state=open]:fade-in-0",
        className
      )}
      {...props}
    />
  );
}

function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content> & {
  side?: "top" | "right" | "bottom" | "left";
  showCloseButton?: boolean;
}) {
  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Content
        data-slot="sheet-content"
        className={cn(
          "we:fixed we:z-50 we:flex we:flex-col we:gap-4 we:bg-background we:shadow-lg we:transition we:ease-in-out we:data-[state=closed]:animate-out we:data-[state=closed]:duration-300 we:data-[state=open]:animate-in we:data-[state=open]:duration-500",
          side === "right" &&
            "we:inset-y-0 we:right-0 we:h-full we:w-3/4 we:border-l we:data-[state=closed]:slide-out-to-right we:data-[state=open]:slide-in-from-right we:sm:max-w-sm",
          side === "left" &&
            "we:inset-y-0 we:left-0 we:h-full we:w-3/4 we:border-r we:data-[state=closed]:slide-out-to-left we:data-[state=open]:slide-in-from-left we:sm:max-w-sm",
          side === "top" &&
            "we:inset-x-0 we:top-0 we:h-auto we:border-b we:data-[state=closed]:slide-out-to-top we:data-[state=open]:slide-in-from-top",
          side === "bottom" &&
            "we:inset-x-0 we:bottom-0 we:h-auto we:border-t we:data-[state=closed]:slide-out-to-bottom we:data-[state=open]:slide-in-from-bottom",
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <SheetPrimitive.Close className="we:absolute we:top-4 we:right-4 we:rounded-xs we:opacity-70 we:ring-offset-background we:transition-opacity we:hover:opacity-100 we:focus:ring-2 we:focus:ring-ring we:focus:ring-offset-2 we:focus:outline-hidden we:disabled:pointer-events-none we:data-[state=open]:bg-secondary">
            <XIcon className="we:size-4" />
            <span className="we:sr-only">Close</span>
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Content>
    </SheetPortal>
  );
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("we:flex we:flex-col we:gap-1.5 we:p-4", className)}
      {...props}
    />
  );
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn("we:mt-auto we:flex we:flex-col we:gap-2 we:p-4", className)}
      {...props}
    />
  );
}

function SheetTitle({ className, ...props }: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn("we:font-semibold we:text-foreground", className)}
      {...props}
    />
  );
}

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Description>) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("we:text-sm we:text-muted-foreground", className)}
      {...props}
    />
  );
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
};
