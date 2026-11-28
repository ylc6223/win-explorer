import { cn } from "@/lib/utils";

function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "we:pointer-events-none we:inline-flex we:h-5 we:w-fit we:min-w-5 we:items-center we:justify-center we:gap-1 we:rounded-sm we:bg-muted we:px-1 we:font-sans we:text-xs we:font-medium we:text-muted-foreground we:select-none",
        "we:[&_svg:not([class*=size-])]:size-3",
        "we:[[data-slot=tooltip-content]_&]:bg-background/20 we:[[data-slot=tooltip-content]_&]:text-background we:dark:[[data-slot=tooltip-content]_&]:bg-background/10",
        className
      )}
      {...props}
    />
  );
}

function KbdGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <kbd
      data-slot="kbd-group"
      className={cn("we:inline-flex we:items-center we:gap-1", className)}
      {...props}
    />
  );
}

export { Kbd, KbdGroup };
