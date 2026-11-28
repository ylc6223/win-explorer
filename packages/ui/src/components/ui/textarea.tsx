import { cn } from "@/lib/utils";
import type * as React from "react";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "we:flex we:field-sizing-content we:min-h-16 we:w-full we:rounded-md we:border we:border-input we:bg-transparent we:px-3 we:py-2 we:text-base we:shadow-xs we:transition-[color,box-shadow] we:outline-none we:placeholder:text-muted-foreground we:focus-visible:border-ring we:focus-visible:ring-[3px] we:focus-visible:ring-ring/50 we:disabled:cursor-not-allowed we:disabled:opacity-50 we:aria-invalid:border-destructive we:aria-invalid:ring-destructive/20 we:md:text-sm we:dark:bg-input/30 we:dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  );
}

export { Textarea };
