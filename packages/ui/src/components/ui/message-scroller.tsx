import { cn } from "@/lib/utils";
import {
  MessageScroller as MessageScrollerPrimitive,
  useMessageScroller,
  useMessageScrollerScrollable,
  useMessageScrollerVisibility,
} from "@shadcn/react/message-scroller";
import { ArrowDownIcon } from "lucide-react";
import type * as React from "react";

import { Button } from "@/components/ui/button";

function MessageScrollerProvider(
  props: React.ComponentProps<typeof MessageScrollerPrimitive.Provider>
) {
  return <MessageScrollerPrimitive.Provider {...props} />;
}

function MessageScroller({
  className,
  ...props
}: React.ComponentProps<typeof MessageScrollerPrimitive.Root>) {
  return (
    <MessageScrollerPrimitive.Root
      data-slot="message-scroller"
      className={cn(
        "we:group/message-scroller we:relative we:flex we:size-full we:min-h-0 we:flex-col we:overflow-hidden",
        className
      )}
      {...props}
    />
  );
}

function MessageScrollerViewport({
  className,
  ...props
}: React.ComponentProps<typeof MessageScrollerPrimitive.Viewport>) {
  return (
    <MessageScrollerPrimitive.Viewport
      data-slot="message-scroller-viewport"
      className={cn(
        "we:size-full we:min-h-0 we:min-w-0 we:scroll-fade-b we:scrollbar-thin we:scrollbar-gutter-stable we:overflow-y-auto we:overscroll-contain we:contain-content we:data-autoscrolling:scrollbar-none we:data-pending-scroll:invisible",
        className
      )}
      {...props}
    />
  );
}

function MessageScrollerContent({
  className,
  ...props
}: React.ComponentProps<typeof MessageScrollerPrimitive.Content>) {
  return (
    <MessageScrollerPrimitive.Content
      data-slot="message-scroller-content"
      className={cn("we:flex we:h-max we:min-h-full we:flex-col we:gap-8", className)}
      {...props}
    />
  );
}

function MessageScrollerItem({
  className,
  scrollAnchor = false,
  ...props
}: React.ComponentProps<typeof MessageScrollerPrimitive.Item>) {
  return (
    <MessageScrollerPrimitive.Item
      data-slot="message-scroller-item"
      scrollAnchor={scrollAnchor}
      className={cn(
        "we:min-w-0 we:shrink-0 we:[contain-intrinsic-size:auto_10rem] we:[content-visibility:auto]",
        className
      )}
      {...props}
    />
  );
}

function MessageScrollerButton({
  direction = "end",
  className,
  children,
  render,
  variant = "secondary",
  size = "icon-sm",
  ...props
}: React.ComponentProps<typeof MessageScrollerPrimitive.Button> &
  Pick<React.ComponentProps<typeof Button>, "variant" | "size">) {
  return (
    <MessageScrollerPrimitive.Button
      data-slot="message-scroller-button"
      data-direction={direction}
      data-variant={variant}
      data-size={size}
      direction={direction}
      className={cn(
        "we:absolute we:inset-s-1/2 we:-translate-x-1/2 we:border-border we:bg-background we:text-foreground we:transition-[translate,scale,opacity] we:duration-200 we:hover:bg-muted we:hover:text-foreground we:data-[active=false]:pointer-events-none we:data-[active=false]:scale-95 we:data-[active=false]:opacity-0 we:data-[active=false]:duration-400 we:data-[active=false]:ease-[cubic-bezier(0.7,0,0.84,0)] we:data-[active=true]:translate-y-0 we:data-[active=true]:scale-100 we:data-[active=true]:opacity-100 we:data-[active=true]:ease-[cubic-bezier(0.23,1,0.32,1)] we:data-[direction=end]:bottom-4 we:data-[direction=end]:data-[active=false]:translate-y-full we:data-[direction=start]:top-4 we:data-[direction=start]:data-[active=false]:-translate-y-full we:rtl:translate-x-1/2 we:data-[direction=start]:[&_svg]:rotate-180",
        className
      )}
      render={render ?? <Button variant={variant} size={size} />}
      {...props}
    >
      {children ?? (
        <>
          <ArrowDownIcon />
          <span className="we:sr-only">
            {direction === "end" ? "Scroll to end" : "Scroll to start"}
          </span>
        </>
      )}
    </MessageScrollerPrimitive.Button>
  );
}

export {
  MessageScrollerProvider,
  MessageScroller,
  MessageScrollerViewport,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerButton,
  useMessageScroller,
  useMessageScrollerScrollable,
  useMessageScrollerVisibility,
};
