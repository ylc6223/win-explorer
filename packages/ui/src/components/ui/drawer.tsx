import { cn } from "@/lib/utils";
import type * as React from "react";
import { Drawer as DrawerPrimitive } from "vaul";

function Drawer({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Root>) {
  return <DrawerPrimitive.Root data-slot="drawer" {...props} />;
}

function DrawerTrigger({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Trigger>) {
  return <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />;
}

function DrawerPortal({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Portal>) {
  return <DrawerPrimitive.Portal data-slot="drawer-portal" {...props} />;
}

function DrawerClose({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Close>) {
  return <DrawerPrimitive.Close data-slot="drawer-close" {...props} />;
}

function DrawerOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Overlay>) {
  return (
    <DrawerPrimitive.Overlay
      data-slot="drawer-overlay"
      className={cn(
        "we:fixed we:inset-0 we:z-50 we:bg-black/50 we:data-[state=closed]:animate-out we:data-[state=closed]:fade-out-0 we:data-[state=open]:animate-in we:data-[state=open]:fade-in-0",
        className
      )}
      {...props}
    />
  );
}

function DrawerContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Content>) {
  return (
    <DrawerPortal data-slot="drawer-portal">
      <DrawerOverlay />
      <DrawerPrimitive.Content
        data-slot="drawer-content"
        className={cn(
          "we:group/drawer-content we:fixed we:z-50 we:flex we:h-auto we:flex-col we:bg-background",
          "we:data-[vaul-drawer-direction=top]:inset-x-0 we:data-[vaul-drawer-direction=top]:top-0 we:data-[vaul-drawer-direction=top]:mb-24 we:data-[vaul-drawer-direction=top]:max-h-[80vh] we:data-[vaul-drawer-direction=top]:rounded-b-lg we:data-[vaul-drawer-direction=top]:border-b",
          "we:data-[vaul-drawer-direction=bottom]:inset-x-0 we:data-[vaul-drawer-direction=bottom]:bottom-0 we:data-[vaul-drawer-direction=bottom]:mt-24 we:data-[vaul-drawer-direction=bottom]:max-h-[80vh] we:data-[vaul-drawer-direction=bottom]:rounded-t-lg we:data-[vaul-drawer-direction=bottom]:border-t",
          "we:data-[vaul-drawer-direction=right]:inset-y-0 we:data-[vaul-drawer-direction=right]:right-0 we:data-[vaul-drawer-direction=right]:w-3/4 we:data-[vaul-drawer-direction=right]:border-l we:data-[vaul-drawer-direction=right]:sm:max-w-sm",
          "we:data-[vaul-drawer-direction=left]:inset-y-0 we:data-[vaul-drawer-direction=left]:left-0 we:data-[vaul-drawer-direction=left]:w-3/4 we:data-[vaul-drawer-direction=left]:border-r we:data-[vaul-drawer-direction=left]:sm:max-w-sm",
          className
        )}
        {...props}
      >
        <div className="we:mx-auto we:mt-4 we:hidden we:h-2 we:w-[100px] we:shrink-0 we:rounded-full we:bg-muted we:group-data-[vaul-drawer-direction=bottom]/drawer-content:block" />
        {children}
      </DrawerPrimitive.Content>
    </DrawerPortal>
  );
}

function DrawerHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-header"
      className={cn(
        "we:flex we:flex-col we:gap-0.5 we:p-4 we:group-data-[vaul-drawer-direction=bottom]/drawer-content:text-center we:group-data-[vaul-drawer-direction=top]/drawer-content:text-center we:md:gap-1.5 we:md:text-left",
        className
      )}
      {...props}
    />
  );
}

function DrawerFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-footer"
      className={cn("we:mt-auto we:flex we:flex-col we:gap-2 we:p-4", className)}
      {...props}
    />
  );
}

function DrawerTitle({ className, ...props }: React.ComponentProps<typeof DrawerPrimitive.Title>) {
  return (
    <DrawerPrimitive.Title
      data-slot="drawer-title"
      className={cn("we:font-semibold we:text-foreground", className)}
      {...props}
    />
  );
}

function DrawerDescription({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Description>) {
  return (
    <DrawerPrimitive.Description
      data-slot="drawer-description"
      className={cn("we:text-sm we:text-muted-foreground", className)}
      {...props}
    />
  );
}

export {
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
};
