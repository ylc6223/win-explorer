import { cn } from "@/lib/utils";
import { Label as LabelPrimitive } from "radix-ui";
import type * as React from "react";

function Label({ className, ...props }: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        "we:flex we:items-center we:gap-2 we:text-sm we:leading-none we:font-medium we:select-none we:group-data-[disabled=true]:pointer-events-none we:group-data-[disabled=true]:opacity-50 we:peer-disabled:cursor-not-allowed we:peer-disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}

export { Label };
