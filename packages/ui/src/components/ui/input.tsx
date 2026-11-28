import { cn } from "@/lib/utils";
import type * as React from "react";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "we:h-9 we:w-full we:min-w-0 we:rounded-md we:border we:border-input we:bg-transparent we:px-3 we:py-1 we:text-base we:shadow-xs we:transition-[color,box-shadow] we:outline-none we:selection:bg-primary we:selection:text-primary-foreground we:file:inline-flex we:file:h-7 we:file:border-0 we:file:bg-transparent we:file:text-sm we:file:font-medium we:file:text-foreground we:placeholder:text-muted-foreground we:disabled:pointer-events-none we:disabled:cursor-not-allowed we:disabled:opacity-50 we:md:text-sm we:dark:bg-input/30",
        "we:focus-visible:border-ring we:focus-visible:ring-[3px] we:focus-visible:ring-ring/50",
        "we:aria-invalid:border-destructive we:aria-invalid:ring-destructive/20 we:dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  );
}

export { Input };
