import { cn } from "@/lib/utils";
import { type VariantProps, cva } from "class-variance-authority";
import type * as React from "react";

const alertVariants = cva(
  "we:relative we:grid we:w-full we:grid-cols-[0_1fr] we:items-start we:gap-y-0.5 we:rounded-lg we:border we:px-4 we:py-3 we:text-sm we:has-[>svg]:grid-cols-[calc(var(--spacing)*4)_1fr] we:has-[>svg]:gap-x-3 we:[&>svg]:size-4 we:[&>svg]:translate-y-0.5 we:[&>svg]:text-current",
  {
    variants: {
      variant: {
        default: "we:bg-card we:text-card-foreground",
        destructive:
          "we:bg-card we:text-destructive we:*:data-[slot=alert-description]:text-destructive/90 we:[&>svg]:text-current",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function Alert({
  className,
  variant,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn(
        "we:col-start-2 we:line-clamp-1 we:min-h-4 we:font-medium we:tracking-tight",
        className
      )}
      {...props}
    />
  );
}

function AlertDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        "we:col-start-2 we:grid we:justify-items-start we:gap-1 we:text-sm we:text-muted-foreground we:[&_p]:leading-relaxed",
        className
      )}
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription };
