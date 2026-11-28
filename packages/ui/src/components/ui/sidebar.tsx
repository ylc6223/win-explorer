"use client";

import { cn } from "@/lib/utils";
import { type VariantProps, cva } from "class-variance-authority";
import { PanelLeftIcon } from "lucide-react";
import { Slot } from "radix-ui";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useIsMobile } from "@/hooks/use-mobile";

const SIDEBAR_COOKIE_NAME = "sidebar_state";
const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;
const SIDEBAR_WIDTH = "16rem";
const SIDEBAR_WIDTH_MOBILE = "18rem";
const SIDEBAR_WIDTH_ICON = "3rem";
const SIDEBAR_KEYBOARD_SHORTCUT = "b";

type SidebarContextProps = {
  state: "expanded" | "collapsed";
  open: boolean;
  setOpen: (open: boolean) => void;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
  isMobile: boolean;
  toggleSidebar: () => void;
};

const SidebarContext = React.createContext<SidebarContextProps | null>(null);

function useSidebar() {
  const context = React.useContext(SidebarContext);
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.");
  }

  return context;
}

function SidebarProvider({
  defaultOpen = true,
  open: openProp,
  onOpenChange: setOpenProp,
  className,
  style,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const isMobile = useIsMobile();
  const [openMobile, setOpenMobile] = React.useState(false);

  // This is the internal state of the sidebar.
  // We use openProp and setOpenProp for control from outside the component.
  const [_open, _setOpen] = React.useState(defaultOpen);
  const open = openProp ?? _open;
  const setOpen = React.useCallback(
    (value: boolean | ((value: boolean) => boolean)) => {
      const openState = typeof value === "function" ? value(open) : value;
      if (setOpenProp) {
        setOpenProp(openState);
      } else {
        _setOpen(openState);
      }

      // This sets the cookie to keep the sidebar state.
      document.cookie = `${SIDEBAR_COOKIE_NAME}=${openState}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}`;
    },
    [setOpenProp, open]
  );

  // Helper to toggle the sidebar.
  const toggleSidebar = React.useCallback(() => {
    return isMobile ? setOpenMobile((open) => !open) : setOpen((open) => !open);
  }, [isMobile, setOpen, setOpenMobile]);

  // Adds a keyboard shortcut to toggle the sidebar.
  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === SIDEBAR_KEYBOARD_SHORTCUT && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        toggleSidebar();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleSidebar]);

  // We add a state so that we can do data-state="expanded" or "collapsed".
  // This makes it easier to style the sidebar with Tailwind classes.
  const state = open ? "expanded" : "collapsed";

  const contextValue = React.useMemo<SidebarContextProps>(
    () => ({
      state,
      open,
      setOpen,
      isMobile,
      openMobile,
      setOpenMobile,
      toggleSidebar,
    }),
    [state, open, setOpen, isMobile, openMobile, setOpenMobile, toggleSidebar]
  );

  return (
    <SidebarContext.Provider value={contextValue}>
      <TooltipProvider delayDuration={0}>
        <div
          data-slot="sidebar-wrapper"
          style={
            {
              "--sidebar-width": SIDEBAR_WIDTH,
              "--sidebar-width-icon": SIDEBAR_WIDTH_ICON,
              ...style,
            } as React.CSSProperties
          }
          className={cn(
            "we:group/sidebar-wrapper we:flex we:min-h-svh we:w-full we:has-data-[variant=inset]:bg-sidebar",
            className
          )}
          {...props}
        >
          {children}
        </div>
      </TooltipProvider>
    </SidebarContext.Provider>
  );
}

function Sidebar({
  side = "left",
  variant = "sidebar",
  collapsible = "offcanvas",
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  side?: "left" | "right";
  variant?: "sidebar" | "floating" | "inset";
  collapsible?: "offcanvas" | "icon" | "none";
}) {
  const { isMobile, state, openMobile, setOpenMobile } = useSidebar();

  if (collapsible === "none") {
    return (
      <div
        data-slot="sidebar"
        className={cn(
          "we:flex we:h-full we:w-(--sidebar-width) we:flex-col we:bg-sidebar we:text-sidebar-foreground",
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }

  if (isMobile) {
    return (
      <Sheet open={openMobile} onOpenChange={setOpenMobile} {...props}>
        <SheetContent
          data-sidebar="sidebar"
          data-slot="sidebar"
          data-mobile="true"
          className="we:w-(--sidebar-width) we:bg-sidebar we:p-0 we:text-sidebar-foreground we:[&>button]:hidden"
          style={
            {
              "--sidebar-width": SIDEBAR_WIDTH_MOBILE,
            } as React.CSSProperties
          }
          side={side}
        >
          <SheetHeader className="we:sr-only">
            <SheetTitle>Sidebar</SheetTitle>
            <SheetDescription>Displays the mobile sidebar.</SheetDescription>
          </SheetHeader>
          <div className="we:flex we:h-full we:w-full we:flex-col">{children}</div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <div
      className="we:group we:peer we:hidden we:text-sidebar-foreground we:md:block"
      data-state={state}
      data-collapsible={state === "collapsed" ? collapsible : ""}
      data-variant={variant}
      data-side={side}
      data-slot="sidebar"
    >
      {/* This is what handles the sidebar gap on desktop */}
      <div
        data-slot="sidebar-gap"
        className={cn(
          "we:relative we:w-(--sidebar-width) we:bg-transparent we:transition-[width] we:duration-200 we:ease-linear",
          "we:group-data-[collapsible=offcanvas]:w-0",
          "we:group-data-[side=right]:rotate-180",
          variant === "floating" || variant === "inset"
            ? "we:group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4)))]"
            : "we:group-data-[collapsible=icon]:w-(--sidebar-width-icon)"
        )}
      />
      <div
        data-slot="sidebar-container"
        className={cn(
          "we:fixed we:inset-y-0 we:z-10 we:hidden we:h-svh we:w-(--sidebar-width) we:transition-[left,right,width] we:duration-200 we:ease-linear we:md:flex",
          side === "left"
            ? "we:left-0 we:group-data-[collapsible=offcanvas]:left-[calc(var(--sidebar-width)*-1)]"
            : "we:right-0 we:group-data-[collapsible=offcanvas]:right-[calc(var(--sidebar-width)*-1)]",
          // Adjust the padding for floating and inset variants.
          variant === "floating" || variant === "inset"
            ? "we:p-2 we:group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4))+2px)]"
            : "we:group-data-[collapsible=icon]:w-(--sidebar-width-icon) we:group-data-[side=left]:border-r we:group-data-[side=right]:border-l",
          className
        )}
        {...props}
      >
        <div
          data-sidebar="sidebar"
          data-slot="sidebar-inner"
          className="we:flex we:h-full we:w-full we:flex-col we:bg-sidebar we:group-data-[variant=floating]:rounded-lg we:group-data-[variant=floating]:border we:group-data-[variant=floating]:border-sidebar-border we:group-data-[variant=floating]:shadow-sm"
        >
          {children}
        </div>
      </div>
    </div>
  );
}

function SidebarTrigger({ className, onClick, ...props }: React.ComponentProps<typeof Button>) {
  const { toggleSidebar } = useSidebar();

  return (
    <Button
      data-sidebar="trigger"
      data-slot="sidebar-trigger"
      variant="ghost"
      size="icon"
      className={cn("we:size-7", className)}
      onClick={(event) => {
        onClick?.(event);
        toggleSidebar();
      }}
      {...props}
    >
      <PanelLeftIcon />
      <span className="we:sr-only">Toggle Sidebar</span>
    </Button>
  );
}

function SidebarRail({ className, ...props }: React.ComponentProps<"button">) {
  const { toggleSidebar } = useSidebar();

  return (
    <button
      data-sidebar="rail"
      data-slot="sidebar-rail"
      aria-label="Toggle Sidebar"
      tabIndex={-1}
      onClick={toggleSidebar}
      title="Toggle Sidebar"
      className={cn(
        "we:absolute we:inset-y-0 we:z-20 we:hidden we:w-4 we:-translate-x-1/2 we:transition-all we:ease-linear we:group-data-[side=left]:-right-4 we:group-data-[side=right]:left-0 we:after:absolute we:after:inset-y-0 we:after:left-1/2 we:after:w-[2px] we:hover:after:bg-sidebar-border we:sm:flex",
        "we:in-data-[side=left]:cursor-w-resize we:in-data-[side=right]:cursor-e-resize",
        "we:[[data-side=left][data-state=collapsed]_&]:cursor-e-resize we:[[data-side=right][data-state=collapsed]_&]:cursor-w-resize",
        "we:group-data-[collapsible=offcanvas]:translate-x-0 we:group-data-[collapsible=offcanvas]:after:left-full we:hover:group-data-[collapsible=offcanvas]:bg-sidebar",
        "we:[[data-side=left][data-collapsible=offcanvas]_&]:-right-2",
        "we:[[data-side=right][data-collapsible=offcanvas]_&]:-left-2",
        className
      )}
      {...props}
    />
  );
}

function SidebarInset({ className, ...props }: React.ComponentProps<"main">) {
  return (
    <main
      data-slot="sidebar-inset"
      className={cn(
        "we:relative we:flex we:w-full we:flex-1 we:flex-col we:bg-background",
        "we:md:peer-data-[variant=inset]:m-2 we:md:peer-data-[variant=inset]:ml-0 we:md:peer-data-[variant=inset]:rounded-xl we:md:peer-data-[variant=inset]:shadow-sm we:md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ml-2",
        className
      )}
      {...props}
    />
  );
}

function SidebarInput({ className, ...props }: React.ComponentProps<typeof Input>) {
  return (
    <Input
      data-slot="sidebar-input"
      data-sidebar="input"
      className={cn("we:h-8 we:w-full we:bg-background we:shadow-none", className)}
      {...props}
    />
  );
}

function SidebarHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-header"
      data-sidebar="header"
      className={cn("we:flex we:flex-col we:gap-2 we:p-2", className)}
      {...props}
    />
  );
}

function SidebarFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-footer"
      data-sidebar="footer"
      className={cn("we:flex we:flex-col we:gap-2 we:p-2", className)}
      {...props}
    />
  );
}

function SidebarSeparator({ className, ...props }: React.ComponentProps<typeof Separator>) {
  return (
    <Separator
      data-slot="sidebar-separator"
      data-sidebar="separator"
      className={cn("we:mx-2 we:w-auto we:bg-sidebar-border", className)}
      {...props}
    />
  );
}

function SidebarContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-content"
      data-sidebar="content"
      className={cn(
        "we:flex we:min-h-0 we:flex-1 we:flex-col we:gap-2 we:overflow-auto we:group-data-[collapsible=icon]:overflow-hidden",
        className
      )}
      {...props}
    />
  );
}

function SidebarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-group"
      data-sidebar="group"
      className={cn("we:relative we:flex we:w-full we:min-w-0 we:flex-col we:p-2", className)}
      {...props}
    />
  );
}

function SidebarGroupLabel({
  className,
  asChild = false,
  ...props
}: React.ComponentProps<"div"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div";

  return (
    <Comp
      data-slot="sidebar-group-label"
      data-sidebar="group-label"
      className={cn(
        "we:flex we:h-8 we:shrink-0 we:items-center we:rounded-md we:px-2 we:text-xs we:font-medium we:text-sidebar-foreground/70 we:ring-sidebar-ring we:outline-hidden we:transition-[margin,opacity] we:duration-200 we:ease-linear we:focus-visible:ring-2 we:[&>svg]:size-4 we:[&>svg]:shrink-0",
        "we:group-data-[collapsible=icon]:-mt-8 we:group-data-[collapsible=icon]:opacity-0",
        className
      )}
      {...props}
    />
  );
}

function SidebarGroupAction({
  className,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="sidebar-group-action"
      data-sidebar="group-action"
      className={cn(
        "we:absolute we:top-3.5 we:right-3 we:flex we:aspect-square we:w-5 we:items-center we:justify-center we:rounded-md we:p-0 we:text-sidebar-foreground we:ring-sidebar-ring we:outline-hidden we:transition-transform we:hover:bg-sidebar-accent we:hover:text-sidebar-accent-foreground we:focus-visible:ring-2 we:[&>svg]:size-4 we:[&>svg]:shrink-0",
        // Increases the hit area of the button on mobile.
        "we:after:absolute we:after:-inset-2 we:md:after:hidden",
        "we:group-data-[collapsible=icon]:hidden",
        className
      )}
      {...props}
    />
  );
}

function SidebarGroupContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-group-content"
      data-sidebar="group-content"
      className={cn("we:w-full we:text-sm", className)}
      {...props}
    />
  );
}

function SidebarMenu({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu"
      data-sidebar="menu"
      className={cn("we:flex we:w-full we:min-w-0 we:flex-col we:gap-1", className)}
      {...props}
    />
  );
}

function SidebarMenuItem({ className, ...props }: React.ComponentProps<"li">) {
  return (
    <li
      data-slot="sidebar-menu-item"
      data-sidebar="menu-item"
      className={cn("we:group/menu-item we:relative", className)}
      {...props}
    />
  );
}

const sidebarMenuButtonVariants = cva(
  "we:peer/menu-button we:flex we:w-full we:items-center we:gap-2 we:overflow-hidden we:rounded-md we:p-2 we:text-left we:text-sm we:ring-sidebar-ring we:outline-hidden we:transition-[width,height,padding] we:group-has-data-[sidebar=menu-action]/menu-item:pr-8 we:group-data-[collapsible=icon]:size-8! we:group-data-[collapsible=icon]:p-2! we:hover:bg-sidebar-accent we:hover:text-sidebar-accent-foreground we:focus-visible:ring-2 we:active:bg-sidebar-accent we:active:text-sidebar-accent-foreground we:disabled:pointer-events-none we:disabled:opacity-50 we:aria-disabled:pointer-events-none we:aria-disabled:opacity-50 we:data-[active=true]:bg-sidebar-accent we:data-[active=true]:font-medium we:data-[active=true]:text-sidebar-accent-foreground we:data-[state=open]:hover:bg-sidebar-accent we:data-[state=open]:hover:text-sidebar-accent-foreground we:[&>span:last-child]:truncate we:[&>svg]:size-4 we:[&>svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "we:hover:bg-sidebar-accent we:hover:text-sidebar-accent-foreground",
        outline:
          "we:bg-background we:shadow-[0_0_0_1px_var(--sidebar-border)] we:hover:bg-sidebar-accent we:hover:text-sidebar-accent-foreground we:hover:shadow-[0_0_0_1px_var(--sidebar-accent)]",
      },
      size: {
        default: "we:h-8 we:text-sm",
        sm: "we:h-7 we:text-xs",
        lg: "we:h-12 we:text-sm we:group-data-[collapsible=icon]:p-0!",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

function SidebarMenuButton({
  asChild = false,
  isActive = false,
  variant = "default",
  size = "default",
  tooltip,
  className,
  ...props
}: React.ComponentProps<"button"> & {
  asChild?: boolean;
  isActive?: boolean;
  tooltip?: string | React.ComponentProps<typeof TooltipContent>;
} & VariantProps<typeof sidebarMenuButtonVariants>) {
  const Comp = asChild ? Slot.Root : "button";
  const { isMobile, state } = useSidebar();

  const button = (
    <Comp
      data-slot="sidebar-menu-button"
      data-sidebar="menu-button"
      data-size={size}
      data-active={isActive}
      className={cn(sidebarMenuButtonVariants({ variant, size }), className)}
      {...props}
    />
  );

  if (!tooltip) {
    return button;
  }

  if (typeof tooltip === "string") {
    tooltip = {
      children: tooltip,
    };
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent
        side="right"
        align="center"
        hidden={state !== "collapsed" || isMobile}
        {...tooltip}
      />
    </Tooltip>
  );
}

function SidebarMenuAction({
  className,
  asChild = false,
  showOnHover = false,
  ...props
}: React.ComponentProps<"button"> & {
  asChild?: boolean;
  showOnHover?: boolean;
}) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="sidebar-menu-action"
      data-sidebar="menu-action"
      className={cn(
        "we:absolute we:top-1.5 we:right-1 we:flex we:aspect-square we:w-5 we:items-center we:justify-center we:rounded-md we:p-0 we:text-sidebar-foreground we:ring-sidebar-ring we:outline-hidden we:transition-transform we:peer-hover/menu-button:text-sidebar-accent-foreground we:hover:bg-sidebar-accent we:hover:text-sidebar-accent-foreground we:focus-visible:ring-2 we:[&>svg]:size-4 we:[&>svg]:shrink-0",
        // Increases the hit area of the button on mobile.
        "we:after:absolute we:after:-inset-2 we:md:after:hidden",
        "we:peer-data-[size=sm]/menu-button:top-1",
        "we:peer-data-[size=default]/menu-button:top-1.5",
        "we:peer-data-[size=lg]/menu-button:top-2.5",
        "we:group-data-[collapsible=icon]:hidden",
        showOnHover &&
          "we:group-focus-within/menu-item:opacity-100 we:group-hover/menu-item:opacity-100 we:peer-data-[active=true]/menu-button:text-sidebar-accent-foreground we:data-[state=open]:opacity-100 we:md:opacity-0",
        className
      )}
      {...props}
    />
  );
}

function SidebarMenuBadge({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-menu-badge"
      data-sidebar="menu-badge"
      className={cn(
        "we:pointer-events-none we:absolute we:right-1 we:flex we:h-5 we:min-w-5 we:items-center we:justify-center we:rounded-md we:px-1 we:text-xs we:font-medium we:text-sidebar-foreground we:tabular-nums we:select-none",
        "we:peer-hover/menu-button:text-sidebar-accent-foreground we:peer-data-[active=true]/menu-button:text-sidebar-accent-foreground",
        "we:peer-data-[size=sm]/menu-button:top-1",
        "we:peer-data-[size=default]/menu-button:top-1.5",
        "we:peer-data-[size=lg]/menu-button:top-2.5",
        "we:group-data-[collapsible=icon]:hidden",
        className
      )}
      {...props}
    />
  );
}

function SidebarMenuSkeleton({
  className,
  showIcon = false,
  ...props
}: React.ComponentProps<"div"> & {
  showIcon?: boolean;
}) {
  // Random width between 50 to 90%.
  const width = React.useMemo(() => {
    return `${Math.floor(Math.random() * 40) + 50}%`;
  }, []);

  return (
    <div
      data-slot="sidebar-menu-skeleton"
      data-sidebar="menu-skeleton"
      className={cn("we:flex we:h-8 we:items-center we:gap-2 we:rounded-md we:px-2", className)}
      {...props}
    >
      {showIcon && (
        <Skeleton className="we:size-4 we:rounded-md" data-sidebar="menu-skeleton-icon" />
      )}
      <Skeleton
        className="we:h-4 we:max-w-(--skeleton-width) we:flex-1"
        data-sidebar="menu-skeleton-text"
        style={
          {
            "--skeleton-width": width,
          } as React.CSSProperties
        }
      />
    </div>
  );
}

function SidebarMenuSub({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu-sub"
      data-sidebar="menu-sub"
      className={cn(
        "we:mx-3.5 we:flex we:min-w-0 we:translate-x-px we:flex-col we:gap-1 we:border-l we:border-sidebar-border we:px-2.5 we:py-0.5",
        "we:group-data-[collapsible=icon]:hidden",
        className
      )}
      {...props}
    />
  );
}

function SidebarMenuSubItem({ className, ...props }: React.ComponentProps<"li">) {
  return (
    <li
      data-slot="sidebar-menu-sub-item"
      data-sidebar="menu-sub-item"
      className={cn("we:group/menu-sub-item we:relative", className)}
      {...props}
    />
  );
}

function SidebarMenuSubButton({
  asChild = false,
  size = "md",
  isActive = false,
  className,
  ...props
}: React.ComponentProps<"a"> & {
  asChild?: boolean;
  size?: "sm" | "md";
  isActive?: boolean;
}) {
  const Comp = asChild ? Slot.Root : "a";

  return (
    <Comp
      data-slot="sidebar-menu-sub-button"
      data-sidebar="menu-sub-button"
      data-size={size}
      data-active={isActive}
      className={cn(
        "we:flex we:h-7 we:min-w-0 we:-translate-x-px we:items-center we:gap-2 we:overflow-hidden we:rounded-md we:px-2 we:text-sidebar-foreground we:ring-sidebar-ring we:outline-hidden we:hover:bg-sidebar-accent we:hover:text-sidebar-accent-foreground we:focus-visible:ring-2 we:active:bg-sidebar-accent we:active:text-sidebar-accent-foreground we:disabled:pointer-events-none we:disabled:opacity-50 we:aria-disabled:pointer-events-none we:aria-disabled:opacity-50 we:[&>span:last-child]:truncate we:[&>svg]:size-4 we:[&>svg]:shrink-0 we:[&>svg]:text-sidebar-accent-foreground",
        "we:data-[active=true]:bg-sidebar-accent we:data-[active=true]:text-sidebar-accent-foreground",
        size === "sm" && "we:text-xs",
        size === "md" && "we:text-sm",
        "we:group-data-[collapsible=icon]:hidden",
        className
      )}
      {...props}
    />
  );
}

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
};
