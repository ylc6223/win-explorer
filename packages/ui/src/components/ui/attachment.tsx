import { cn } from "@/lib/utils";
import { type VariantProps, cva } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";

import { Button } from "@/components/ui/button";

const attachmentVariants = cva(
  "we:group/attachment we:relative we:flex we:w-fit we:max-w-full we:min-w-0 we:shrink-0 we:flex-wrap we:rounded-xl we:border we:bg-card we:text-card-foreground we:transition-colors we:focus-within:ring-1 we:focus-within:ring-ring/50 we:has-[>a,>button]:hover:bg-muted/50 we:data-[state=error]:border-destructive/30 we:data-[state=idle]:border-dashed",
  {
    variants: {
      size: {
        default:
          "we:gap-2 we:text-sm we:has-data-[slot=attachment-content]:px-2.5 we:has-data-[slot=attachment-content]:py-2 we:has-data-[slot=attachment-media]:p-2",
        sm: "we:gap-2.5 we:text-xs we:has-data-[slot=attachment-content]:px-2 we:has-data-[slot=attachment-content]:py-1.5 we:has-data-[slot=attachment-media]:p-1.5",
        xs: "we:gap-1.5 we:rounded-lg we:text-xs we:has-data-[slot=attachment-content]:px-1.5 we:has-data-[slot=attachment-content]:py-1 we:has-data-[slot=attachment-media]:p-1",
      },
      orientation: {
        horizontal: "we:min-w-40 we:items-center",
        vertical: "we:w-24 we:flex-col we:has-data-[slot=attachment-content]:w-30",
      },
    },
  }
);

function Attachment({
  className,
  state = "done",
  size = "default",
  orientation = "horizontal",
  ...props
}: React.ComponentProps<"div"> &
  VariantProps<typeof attachmentVariants> & {
    state?: "idle" | "uploading" | "processing" | "error" | "done";
  }) {
  return (
    <div
      data-slot="attachment"
      data-state={state}
      data-size={size}
      data-orientation={orientation}
      className={cn(attachmentVariants({ size, orientation }), className)}
      {...props}
    />
  );
}

const attachmentMediaVariants = cva(
  "we:relative we:flex we:aspect-square we:w-10 we:shrink-0 we:items-center we:justify-center we:overflow-hidden we:rounded-lg we:bg-muted we:text-foreground we:group-data-[orientation=vertical]/attachment:w-full we:group-data-[size=sm]/attachment:w-8 we:group-data-[size=xs]/attachment:w-7 we:group-data-[size=xs]/attachment:rounded-md we:group-data-[state=error]/attachment:bg-destructive/10 we:group-data-[state=error]/attachment:text-destructive we:group-data-[orientation=vertical]/attachment:*:data-[slot=spinner]:size-6! we:[&_svg]:pointer-events-none we:[&_svg:not([class*=size-])]:size-4 we:group-data-[orientation=vertical]/attachment:[&_svg:not([class*=size-])]:size-6 we:group-data-[size=xs]/attachment:[&_svg:not([class*=size-])]:size-3.5",
  {
    variants: {
      variant: {
        icon: "we:",
        image:
          "we:opacity-60 we:group-data-[state=done]/attachment:opacity-100 we:group-data-[state=idle]/attachment:opacity-100 we:*:[img]:aspect-square we:*:[img]:w-full we:*:[img]:object-cover",
      },
    },
    defaultVariants: {
      variant: "icon",
    },
  }
);

function AttachmentMedia({
  className,
  variant = "icon",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof attachmentMediaVariants>) {
  return (
    <div
      data-slot="attachment-media"
      data-variant={variant}
      className={cn(attachmentMediaVariants({ variant }), className)}
      {...props}
    />
  );
}

function AttachmentContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="attachment-content"
      className={cn(
        "we:max-w-full we:min-w-0 we:flex-1 we:leading-tight we:group-data-[orientation=vertical]/attachment:px-1",
        className
      )}
      {...props}
    />
  );
}

function AttachmentTitle({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="attachment-title"
      className={cn(
        "we:block we:max-w-full we:min-w-0 we:truncate we:font-medium we:group-data-[state=processing]/attachment:shimmer we:group-data-[state=uploading]/attachment:shimmer",
        className
      )}
      {...props}
    />
  );
}

function AttachmentDescription({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="attachment-description"
      className={cn(
        "we:mt-0.5 we:block we:min-w-0 we:truncate we:text-xs we:text-muted-foreground we:group-data-[state=error]/attachment:text-destructive/80",
        "we:max-w-full",
        className
      )}
      {...props}
    />
  );
}

function AttachmentActions({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="attachment-actions"
      className={cn(
        "we:relative we:z-20 we:flex we:shrink-0 we:items-center we:group-data-[orientation=vertical]/attachment:absolute we:group-data-[orientation=vertical]/attachment:top-3 we:group-data-[orientation=vertical]/attachment:right-3 we:group-data-[orientation=vertical]/attachment:gap-1",
        className
      )}
      {...props}
    />
  );
}

function AttachmentAction({
  className,
  variant,
  size = "icon-xs",
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <Button
      data-slot="attachment-action"
      variant={variant ?? "ghost"}
      size={size}
      className={cn(className)}
      {...props}
    />
  );
}

function AttachmentTrigger({
  className,
  asChild = false,
  type,
  ...props
}: React.ComponentProps<"button"> & {
  asChild?: boolean;
}) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="attachment-trigger"
      type={asChild ? undefined : (type ?? "button")}
      className={cn("we:absolute we:inset-0 we:z-10 we:outline-none", className)}
      {...props}
    />
  );
}

function AttachmentGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="attachment-group"
      className={cn(
        "we:flex we:min-w-0 we:scroll-fade-x we:snap-x we:snap-mandatory we:scroll-px-1 we:scrollbar-none we:gap-3 we:overflow-x-auto we:overscroll-x-contain we:py-1 we:*:data-[slot=attachment]:flex-none we:*:data-[slot=attachment]:snap-start",
        className
      )}
      {...props}
    />
  );
}

export {
  Attachment,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentContent,
  AttachmentTitle,
  AttachmentDescription,
  AttachmentActions,
  AttachmentAction,
  AttachmentTrigger,
};
