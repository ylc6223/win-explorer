import { cn } from "@/lib/utils";
import { cva } from "class-variance-authority";
import { ChevronDownIcon } from "lucide-react";
import { NavigationMenu as NavigationMenuPrimitive } from "radix-ui";
import type * as React from "react";

function NavigationMenu({
  className,
  children,
  viewport = true,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.Root> & {
  viewport?: boolean;
}) {
  return (
    <NavigationMenuPrimitive.Root
      data-slot="navigation-menu"
      data-viewport={viewport}
      className={cn(
        "we:group/navigation-menu we:relative we:flex we:max-w-max we:flex-1 we:items-center we:justify-center",
        className
      )}
      {...props}
    >
      {children}
      {viewport && <NavigationMenuViewport />}
    </NavigationMenuPrimitive.Root>
  );
}

function NavigationMenuList({
  className,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.List>) {
  return (
    <NavigationMenuPrimitive.List
      data-slot="navigation-menu-list"
      className={cn(
        "we:group we:flex we:flex-1 we:list-none we:items-center we:justify-center we:gap-1",
        className
      )}
      {...props}
    />
  );
}

function NavigationMenuItem({
  className,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.Item>) {
  return (
    <NavigationMenuPrimitive.Item
      data-slot="navigation-menu-item"
      className={cn("we:relative", className)}
      {...props}
    />
  );
}

const navigationMenuTriggerStyle = cva(
  "we:group we:inline-flex we:h-9 we:w-max we:items-center we:justify-center we:rounded-md we:bg-background we:px-4 we:py-2 we:text-sm we:font-medium we:transition-[color,box-shadow] we:outline-none we:hover:bg-accent we:hover:text-accent-foreground we:focus:bg-accent we:focus:text-accent-foreground we:focus-visible:ring-[3px] we:focus-visible:ring-ring/50 we:focus-visible:outline-1 we:disabled:pointer-events-none we:disabled:opacity-50 we:data-[state=open]:bg-accent/50 we:data-[state=open]:text-accent-foreground we:data-[state=open]:hover:bg-accent we:data-[state=open]:focus:bg-accent"
);

function NavigationMenuTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.Trigger>) {
  return (
    <NavigationMenuPrimitive.Trigger
      data-slot="navigation-menu-trigger"
      className={cn(navigationMenuTriggerStyle(), "we:group", className)}
      {...props}
    >
      {children}{" "}
      <ChevronDownIcon
        className="we:relative we:top-[1px] we:ml-1 we:size-3 we:transition we:duration-300 we:group-data-[state=open]:rotate-180"
        aria-hidden="true"
      />
    </NavigationMenuPrimitive.Trigger>
  );
}

function NavigationMenuContent({
  className,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.Content>) {
  return (
    <NavigationMenuPrimitive.Content
      data-slot="navigation-menu-content"
      className={cn(
        "we:top-0 we:left-0 we:w-full we:p-2 we:pr-2.5 we:data-[motion=from-end]:slide-in-from-right-52 we:data-[motion=from-start]:slide-in-from-left-52 we:data-[motion=to-end]:slide-out-to-right-52 we:data-[motion=to-start]:slide-out-to-left-52 we:data-[motion^=from-]:animate-in we:data-[motion^=from-]:fade-in we:data-[motion^=to-]:animate-out we:data-[motion^=to-]:fade-out we:md:absolute we:md:w-auto",
        "we:group-data-[viewport=false]/navigation-menu:top-full we:group-data-[viewport=false]/navigation-menu:mt-1.5 we:group-data-[viewport=false]/navigation-menu:overflow-hidden we:group-data-[viewport=false]/navigation-menu:rounded-md we:group-data-[viewport=false]/navigation-menu:border we:group-data-[viewport=false]/navigation-menu:bg-popover we:group-data-[viewport=false]/navigation-menu:text-popover-foreground we:group-data-[viewport=false]/navigation-menu:shadow we:group-data-[viewport=false]/navigation-menu:duration-200 we:**:data-[slot=navigation-menu-link]:focus:ring-0 we:**:data-[slot=navigation-menu-link]:focus:outline-none we:group-data-[viewport=false]/navigation-menu:data-[state=closed]:animate-out we:group-data-[viewport=false]/navigation-menu:data-[state=closed]:fade-out-0 we:group-data-[viewport=false]/navigation-menu:data-[state=closed]:zoom-out-95 we:group-data-[viewport=false]/navigation-menu:data-[state=open]:animate-in we:group-data-[viewport=false]/navigation-menu:data-[state=open]:fade-in-0 we:group-data-[viewport=false]/navigation-menu:data-[state=open]:zoom-in-95",
        className
      )}
      {...props}
    />
  );
}

function NavigationMenuViewport({
  className,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.Viewport>) {
  return (
    <div
      className={cn(
        "we:absolute we:top-full we:left-0 we:isolate we:z-50 we:flex we:justify-center"
      )}
    >
      <NavigationMenuPrimitive.Viewport
        data-slot="navigation-menu-viewport"
        className={cn(
          "we:origin-top-center we:relative we:mt-1.5 we:h-[var(--radix-navigation-menu-viewport-height)] we:w-full we:overflow-hidden we:rounded-md we:border we:bg-popover we:text-popover-foreground we:shadow we:data-[state=closed]:animate-out we:data-[state=closed]:zoom-out-95 we:data-[state=open]:animate-in we:data-[state=open]:zoom-in-90 we:md:w-[var(--radix-navigation-menu-viewport-width)]",
          className
        )}
        {...props}
      />
    </div>
  );
}

function NavigationMenuLink({
  className,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.Link>) {
  return (
    <NavigationMenuPrimitive.Link
      data-slot="navigation-menu-link"
      className={cn(
        "we:flex we:flex-col we:gap-1 we:rounded-sm we:p-2 we:text-sm we:transition-all we:outline-none we:hover:bg-accent we:hover:text-accent-foreground we:focus:bg-accent we:focus:text-accent-foreground we:focus-visible:ring-[3px] we:focus-visible:ring-ring/50 we:focus-visible:outline-1 we:data-[active=true]:bg-accent/50 we:data-[active=true]:text-accent-foreground we:data-[active=true]:hover:bg-accent we:data-[active=true]:focus:bg-accent we:[&_svg:not([class*=size-])]:size-4 we:[&_svg:not([class*=text-])]:text-muted-foreground",
        className
      )}
      {...props}
    />
  );
}

function NavigationMenuIndicator({
  className,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.Indicator>) {
  return (
    <NavigationMenuPrimitive.Indicator
      data-slot="navigation-menu-indicator"
      className={cn(
        "we:top-full we:z-[1] we:flex we:h-1.5 we:items-end we:justify-center we:overflow-hidden we:data-[state=hidden]:animate-out we:data-[state=hidden]:fade-out we:data-[state=visible]:animate-in we:data-[state=visible]:fade-in",
        className
      )}
      {...props}
    >
      <div className="we:relative we:top-[60%] we:h-2 we:w-2 we:rotate-45 we:rounded-tl-sm we:bg-border we:shadow-md" />
    </NavigationMenuPrimitive.Indicator>
  );
}

export {
  NavigationMenu,
  NavigationMenuList,
  NavigationMenuItem,
  NavigationMenuContent,
  NavigationMenuTrigger,
  NavigationMenuLink,
  NavigationMenuIndicator,
  NavigationMenuViewport,
  navigationMenuTriggerStyle,
};
