import { cn } from "@/lib/utils";
import { type VariantProps, cva } from "class-variance-authority";

function Empty({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="empty"
      className={cn(
        "we:flex we:min-w-0 we:flex-1 we:flex-col we:items-center we:justify-center we:gap-6 we:rounded-lg we:border-dashed we:p-6 we:text-center we:text-balance we:md:p-12",
        className
      )}
      {...props}
    />
  );
}

function EmptyHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="empty-header"
      className={cn(
        "we:flex we:max-w-sm we:flex-col we:items-center we:gap-2 we:text-center",
        className
      )}
      {...props}
    />
  );
}

const emptyMediaVariants = cva(
  "we:mb-2 we:flex we:shrink-0 we:items-center we:justify-center we:[&_svg]:pointer-events-none we:[&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "we:bg-transparent",
        icon: "we:flex we:size-10 we:shrink-0 we:items-center we:justify-center we:rounded-lg we:bg-muted we:text-foreground we:[&_svg:not([class*=size-])]:size-6",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function EmptyMedia({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof emptyMediaVariants>) {
  return (
    <div
      data-slot="empty-icon"
      data-variant={variant}
      className={cn(emptyMediaVariants({ variant, className }))}
      {...props}
    />
  );
}

function EmptyTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="empty-title"
      className={cn("we:text-lg we:font-medium we:tracking-tight", className)}
      {...props}
    />
  );
}

function EmptyDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <div
      data-slot="empty-description"
      className={cn(
        "we:text-sm/relaxed we:text-muted-foreground we:[&>a]:underline we:[&>a]:underline-offset-4 we:[&>a:hover]:text-primary",
        className
      )}
      {...props}
    />
  );
}

function EmptyContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="empty-content"
      className={cn(
        "we:flex we:w-full we:max-w-sm we:min-w-0 we:flex-col we:items-center we:gap-4 we:text-sm we:text-balance",
        className
      )}
      {...props}
    />
  );
}

export { Empty, EmptyHeader, EmptyTitle, EmptyDescription, EmptyContent, EmptyMedia };
