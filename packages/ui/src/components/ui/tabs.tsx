import { cn } from "@/lib/utils";
import { type VariantProps, cva } from "class-variance-authority";
import { Tabs as TabsPrimitive } from "radix-ui";
import type * as React from "react";

function Tabs({
  className,
  orientation = "horizontal",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      orientation={orientation}
      className={cn(
        "we:group/tabs we:flex we:gap-2 we:data-[orientation=horizontal]:flex-col",
        className
      )}
      {...props}
    />
  );
}

const tabsListVariants = cva(
  "we:group/tabs-list we:inline-flex we:w-fit we:items-center we:justify-center we:rounded-lg we:p-[3px] we:text-muted-foreground we:group-data-[orientation=horizontal]/tabs:h-9 we:group-data-[orientation=vertical]/tabs:h-fit we:group-data-[orientation=vertical]/tabs:flex-col we:data-[variant=line]:rounded-none",
  {
    variants: {
      variant: {
        default: "we:bg-muted",
        line: "we:gap-1 we:bg-transparent",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function TabsList({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "we:relative we:inline-flex we:h-[calc(100%-1px)] we:flex-1 we:items-center we:justify-center we:gap-1.5 we:rounded-md we:border we:border-transparent we:px-2 we:py-1 we:text-sm we:font-medium we:whitespace-nowrap we:text-foreground/60 we:transition-all we:group-data-[orientation=vertical]/tabs:w-full we:group-data-[orientation=vertical]/tabs:justify-start we:hover:text-foreground we:focus-visible:border-ring we:focus-visible:ring-[3px] we:focus-visible:ring-ring/50 we:focus-visible:outline-1 we:focus-visible:outline-ring we:disabled:pointer-events-none we:disabled:opacity-50 we:group-data-[variant=default]/tabs-list:data-[state=active]:shadow-sm we:group-data-[variant=line]/tabs-list:data-[state=active]:shadow-none we:dark:text-muted-foreground we:dark:hover:text-foreground we:[&_svg]:pointer-events-none we:[&_svg]:shrink-0 we:[&_svg:not([class*=size-])]:size-4",
        "we:group-data-[variant=line]/tabs-list:bg-transparent we:group-data-[variant=line]/tabs-list:data-[state=active]:bg-transparent we:dark:group-data-[variant=line]/tabs-list:data-[state=active]:border-transparent we:dark:group-data-[variant=line]/tabs-list:data-[state=active]:bg-transparent",
        "we:data-[state=active]:bg-background we:data-[state=active]:text-foreground we:dark:data-[state=active]:border-input we:dark:data-[state=active]:bg-input/30 we:dark:data-[state=active]:text-foreground",
        "we:after:absolute we:after:bg-foreground we:after:opacity-0 we:after:transition-opacity we:group-data-[orientation=horizontal]/tabs:after:inset-x-0 we:group-data-[orientation=horizontal]/tabs:after:bottom-[-5px] we:group-data-[orientation=horizontal]/tabs:after:h-0.5 we:group-data-[orientation=vertical]/tabs:after:inset-y-0 we:group-data-[orientation=vertical]/tabs:after:-right-1 we:group-data-[orientation=vertical]/tabs:after:w-0.5 we:group-data-[variant=line]/tabs-list:data-[state=active]:after:opacity-100",
        className
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("we:flex-1 we:outline-none", className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants };
