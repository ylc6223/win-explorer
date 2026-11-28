import { cn } from "@/lib/utils";
import { type VariantProps, cva } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";

function BubbleGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="bubble-group"
      className={cn("we:flex we:min-w-0 we:flex-col we:gap-2", className)}
      {...props}
    />
  );
}

const bubbleVariants = cva(
  "we:group/bubble we:relative we:flex we:w-fit we:max-w-[80%] we:min-w-0 we:flex-col we:gap-1 we:group-data-[align=end]/message:self-end we:data-[align=end]:self-end we:data-[variant=ghost]:max-w-full",
  {
    variants: {
      variant: {
        default:
          "we:*:data-[slot=bubble-content]:bg-primary we:*:data-[slot=bubble-content]:text-primary-foreground we:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-primary/80",
        secondary:
          "we:*:data-[slot=bubble-content]:bg-secondary we:*:data-[slot=bubble-content]:text-secondary-foreground we:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)]",
        muted:
          "we:*:data-[slot=bubble-content]:bg-muted we:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-[color-mix(in_oklch,var(--muted),var(--foreground)_5%)]",
        tinted:
          "we:*:data-[slot=bubble-content]:bg-[oklch(from_var(--primary)_0.93_calc(c*0.4)_h)] we:*:data-[slot=bubble-content]:text-foreground we:dark:*:data-[slot=bubble-content]:bg-[oklch(from_var(--primary)_0.3_calc(c*0.4)_h)] we:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-[oklch(from_var(--primary)_0.88_calc(c*0.5)_h)] we:dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-[oklch(from_var(--primary)_0.35_calc(c*0.5)_h)]",
        outline:
          "we:*:data-[slot=bubble-content]:border-border we:*:data-[slot=bubble-content]:bg-background we:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-muted we:[&>[data-slot=bubble-content]:is(button,a):hover]:text-foreground we:dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-input/30",
        ghost:
          "we:border-none we:*:data-[slot=bubble-content]:rounded-none we:*:data-[slot=bubble-content]:bg-transparent we:*:data-[slot=bubble-content]:p-0 we:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-muted we:[&>[data-slot=bubble-content]:is(button,a):hover]:text-foreground we:dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-muted/50",
        destructive:
          "we:*:data-[slot=bubble-content]:bg-destructive/10 we:*:data-[slot=bubble-content]:text-destructive we:dark:*:data-[slot=bubble-content]:bg-destructive/20 we:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-destructive/20 we:dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-destructive/30",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function Bubble({
  variant = "default",
  align = "start",
  className,
  ...props
}: React.ComponentProps<"div"> &
  VariantProps<typeof bubbleVariants> & {
    align?: "start" | "end";
  }) {
  return (
    <div
      data-slot="bubble"
      data-variant={variant}
      data-align={align}
      className={cn(bubbleVariants({ variant }), className)}
      {...props}
    />
  );
}

function BubbleContent({
  asChild = false,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  asChild?: boolean;
}) {
  const Comp = asChild ? Slot.Root : "div";

  return (
    <Comp
      data-slot="bubble-content"
      className={cn(
        "we:w-fit we:max-w-full we:min-w-0 we:overflow-hidden we:rounded-xl we:border we:border-transparent we:px-3 we:py-2 we:text-sm we:leading-relaxed we:wrap-break-word we:group-data-[align=end]/bubble:self-end we:[button]:text-left we:[button,a]:transition-colors we:[button,a]:outline-none we:[button,a]:focus-visible:border-ring we:[button,a]:focus-visible:ring-3 we:[button,a]:focus-visible:ring-ring/50",
        className
      )}
      {...props}
    />
  );
}

const bubbleReactionsVariants = cva(
  "we:absolute we:z-10 we:flex we:w-fit we:shrink-0 we:items-center we:justify-center we:gap-1 we:rounded-full we:bg-muted we:px-1.5 we:py-0.5 we:text-sm we:ring-3 we:ring-card we:has-[button]:p-0",
  {
    variants: {
      side: {
        top: "we:top-0 we:-translate-y-3/4",
        bottom: "we:bottom-0 we:translate-y-3/4",
      },
      align: {
        start: "we:left-3",
        end: "we:right-3",
      },
    },
    defaultVariants: {
      side: "bottom",
      align: "end",
    },
  }
);

function BubbleReactions({
  side = "bottom",
  align = "end",
  className,
  ...props
}: React.ComponentProps<"div"> & {
  align?: "start" | "end";
  side?: "top" | "bottom";
}) {
  return (
    <div
      data-slot="bubble-reactions"
      data-align={align}
      data-side={side}
      className={cn(bubbleReactionsVariants({ side, align }), className)}
      {...props}
    />
  );
}

export { BubbleGroup, Bubble, BubbleContent, BubbleReactions };
