import { cn } from "@/lib/utils";
import type * as React from "react";

function MessageGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="message-group"
      className={cn("we:flex we:min-w-0 we:flex-col we:gap-2", className)}
      {...props}
    />
  );
}

function Message({
  className,
  align = "start",
  ...props
}: React.ComponentProps<"div"> & { align?: "start" | "end" }) {
  return (
    <div
      data-slot="message"
      data-align={align}
      className={cn(
        "we:group/message we:relative we:flex we:w-full we:min-w-0 we:gap-2 we:text-sm we:data-[align=end]:flex-row-reverse",
        className
      )}
      {...props}
    />
  );
}

function MessageAvatar({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="message-avatar"
      className={cn(
        "we:flex we:w-fit we:min-w-8 we:shrink-0 we:items-center we:justify-center we:self-end we:overflow-hidden we:rounded-full we:bg-muted we:group-has-data-[slot=message-footer]/message:-translate-y-8",
        className
      )}
      {...props}
    />
  );
}

function MessageContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="message-content"
      className={cn(
        "we:flex we:w-full we:min-w-0 we:flex-col we:gap-2.5 we:wrap-break-word we:group-data-[align=end]/message:*:data-slot:self-end",
        className
      )}
      {...props}
    />
  );
}

function MessageHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="message-header"
      className={cn(
        "we:flex we:max-w-full we:min-w-0 we:items-center we:px-3 we:text-xs we:font-medium we:text-muted-foreground we:group-has-data-[variant=ghost]/message:px-0",
        className
      )}
      {...props}
    />
  );
}

function MessageFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="message-footer"
      className={cn(
        "we:flex we:max-w-full we:min-w-0 we:items-center we:px-3 we:text-xs we:font-medium we:text-muted-foreground we:group-has-data-[variant=ghost]/message:px-0 we:group-data-[align=end]/message:justify-end",
        className
      )}
      {...props}
    />
  );
}

export { MessageGroup, Message, MessageAvatar, MessageContent, MessageFooter, MessageHeader };
