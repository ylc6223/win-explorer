import { cn } from "@/lib/utils";
import { Avatar as AvatarPrimitive } from "radix-ui";
import type * as React from "react";

function Avatar({
  className,
  size = "default",
  ...props
}: React.ComponentProps<typeof AvatarPrimitive.Root> & {
  size?: "default" | "sm" | "lg";
}) {
  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      data-size={size}
      className={cn(
        "we:group/avatar we:relative we:flex we:size-8 we:shrink-0 we:overflow-hidden we:rounded-full we:select-none we:data-[size=lg]:size-10 we:data-[size=sm]:size-6",
        className
      )}
      {...props}
    />
  );
}

function AvatarImage({ className, ...props }: React.ComponentProps<typeof AvatarPrimitive.Image>) {
  return (
    <AvatarPrimitive.Image
      data-slot="avatar-image"
      className={cn("we:aspect-square we:size-full", className)}
      {...props}
    />
  );
}

function AvatarFallback({
  className,
  ...props
}: React.ComponentProps<typeof AvatarPrimitive.Fallback>) {
  return (
    <AvatarPrimitive.Fallback
      data-slot="avatar-fallback"
      className={cn(
        "we:flex we:size-full we:items-center we:justify-center we:rounded-full we:bg-muted we:text-sm we:text-muted-foreground we:group-data-[size=sm]/avatar:text-xs",
        className
      )}
      {...props}
    />
  );
}

function AvatarBadge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="avatar-badge"
      className={cn(
        "we:absolute we:right-0 we:bottom-0 we:z-10 we:inline-flex we:items-center we:justify-center we:rounded-full we:bg-primary we:text-primary-foreground we:ring-2 we:ring-background we:select-none",
        "we:group-data-[size=sm]/avatar:size-2 we:group-data-[size=sm]/avatar:[&>svg]:hidden",
        "we:group-data-[size=default]/avatar:size-2.5 we:group-data-[size=default]/avatar:[&>svg]:size-2",
        "we:group-data-[size=lg]/avatar:size-3 we:group-data-[size=lg]/avatar:[&>svg]:size-2",
        className
      )}
      {...props}
    />
  );
}

function AvatarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="avatar-group"
      className={cn(
        "we:group/avatar-group we:flex we:-space-x-2 we:*:data-[slot=avatar]:ring-2 we:*:data-[slot=avatar]:ring-background",
        className
      )}
      {...props}
    />
  );
}

function AvatarGroupCount({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="avatar-group-count"
      className={cn(
        "we:relative we:flex we:size-8 we:shrink-0 we:items-center we:justify-center we:rounded-full we:bg-muted we:text-sm we:text-muted-foreground we:ring-2 we:ring-background we:group-has-data-[size=lg]/avatar-group:size-10 we:group-has-data-[size=sm]/avatar-group:size-6 we:[&>svg]:size-4 we:group-has-data-[size=lg]/avatar-group:[&>svg]:size-5 we:group-has-data-[size=sm]/avatar-group:[&>svg]:size-3",
        className
      )}
      {...props}
    />
  );
}

export { Avatar, AvatarImage, AvatarFallback, AvatarBadge, AvatarGroup, AvatarGroupCount };
