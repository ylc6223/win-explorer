import { cn } from "@/lib/utils";
import { ChevronDownIcon } from "lucide-react";
import type * as React from "react";

function NativeSelect({
  className,
  size = "default",
  ...props
}: Omit<React.ComponentProps<"select">, "size"> & { size?: "sm" | "default" }) {
  return (
    <div
      className="we:group/native-select we:relative we:w-fit we:has-[select:disabled]:opacity-50"
      data-slot="native-select-wrapper"
    >
      <select
        data-slot="native-select"
        data-size={size}
        className={cn(
          "we:h-9 we:w-full we:min-w-0 we:appearance-none we:rounded-md we:border we:border-input we:bg-transparent we:px-3 we:py-2 we:pr-9 we:text-sm we:shadow-xs we:transition-[color,box-shadow] we:outline-none we:selection:bg-primary we:selection:text-primary-foreground we:placeholder:text-muted-foreground we:disabled:pointer-events-none we:disabled:cursor-not-allowed we:data-[size=sm]:h-8 we:data-[size=sm]:py-1 we:dark:bg-input/30 we:dark:hover:bg-input/50",
          "we:focus-visible:border-ring we:focus-visible:ring-[3px] we:focus-visible:ring-ring/50",
          "we:aria-invalid:border-destructive we:aria-invalid:ring-destructive/20 we:dark:aria-invalid:ring-destructive/40",
          className
        )}
        {...props}
      />
      <ChevronDownIcon
        className="we:pointer-events-none we:absolute we:top-1/2 we:right-3.5 we:size-4 we:-translate-y-1/2 we:text-muted-foreground we:opacity-50 we:select-none"
        aria-hidden="true"
        data-slot="native-select-icon"
      />
    </div>
  );
}

function NativeSelectOption({ className, ...props }: React.ComponentProps<"option">) {
  return (
    <option
      data-slot="native-select-option"
      className={cn("we:bg-[Canvas] we:text-[CanvasText]", className)}
      {...props}
    />
  );
}

function NativeSelectOptGroup({ className, ...props }: React.ComponentProps<"optgroup">) {
  return (
    <optgroup
      data-slot="native-select-optgroup"
      className={cn("we:bg-[Canvas] we:text-[CanvasText]", className)}
      {...props}
    />
  );
}

export { NativeSelect, NativeSelectOptGroup, NativeSelectOption };
