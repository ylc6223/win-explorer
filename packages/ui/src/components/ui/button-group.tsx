import { cn } from "@/lib/utils";
import { type VariantProps, cva } from "class-variance-authority";
import { Slot } from "radix-ui";

import { Separator } from "@/components/ui/separator";

const buttonGroupVariants = cva(
  "we:flex we:w-fit we:items-stretch we:has-[>[data-slot=button-group]]:gap-2 we:[&>*]:focus-visible:relative we:[&>*]:focus-visible:z-10 we:has-[select[aria-hidden=true]:last-child]:[&>[data-slot=select-trigger]:last-of-type]:rounded-r-md we:[&>[data-slot=select-trigger]:not([class*=w-])]:w-fit we:[&>input]:flex-1",
  {
    variants: {
      orientation: {
        horizontal:
          "we:[&>*:not(:first-child)]:rounded-l-none we:[&>*:not(:first-child)]:border-l-0 we:[&>*:not(:last-child)]:rounded-r-none",
        vertical:
          "we:flex-col we:[&>*:not(:first-child)]:rounded-t-none we:[&>*:not(:first-child)]:border-t-0 we:[&>*:not(:last-child)]:rounded-b-none",
      },
    },
    defaultVariants: {
      orientation: "horizontal",
    },
  }
);

function ButtonGroup({
  className,
  orientation,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof buttonGroupVariants>) {
  return (
    <div
      role="group"
      data-slot="button-group"
      data-orientation={orientation}
      className={cn(buttonGroupVariants({ orientation }), className)}
      {...props}
    />
  );
}

function ButtonGroupText({
  className,
  asChild = false,
  ...props
}: React.ComponentProps<"div"> & {
  asChild?: boolean;
}) {
  const Comp = asChild ? Slot.Root : "div";

  return (
    <Comp
      className={cn(
        "we:flex we:items-center we:gap-2 we:rounded-md we:border we:bg-muted we:px-4 we:text-sm we:font-medium we:shadow-xs we:[&_svg]:pointer-events-none we:[&_svg:not([class*=size-])]:size-4",
        className
      )}
      {...props}
    />
  );
}

function ButtonGroupSeparator({
  className,
  orientation = "vertical",
  ...props
}: React.ComponentProps<typeof Separator>) {
  return (
    <Separator
      data-slot="button-group-separator"
      orientation={orientation}
      className={cn(
        "we:relative we:m-0! we:self-stretch we:bg-input we:data-[orientation=vertical]:h-auto",
        className
      )}
      {...props}
    />
  );
}

export { ButtonGroup, ButtonGroupSeparator, ButtonGroupText, buttonGroupVariants };
