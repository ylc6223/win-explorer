import { cn } from "@/lib/utils";
import { CircleIcon } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import type * as React from "react";

function RadioGroup({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root
      data-slot="radio-group"
      className={cn("we:grid we:gap-3", className)}
      {...props}
    />
  );
}

function RadioGroupItem({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(
        "we:aspect-square we:size-4 we:shrink-0 we:rounded-full we:border we:border-input we:text-primary we:shadow-xs we:transition-[color,box-shadow] we:outline-none we:focus-visible:border-ring we:focus-visible:ring-[3px] we:focus-visible:ring-ring/50 we:disabled:cursor-not-allowed we:disabled:opacity-50 we:aria-invalid:border-destructive we:aria-invalid:ring-destructive/20 we:dark:bg-input/30 we:dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    >
      <RadioGroupPrimitive.Indicator
        data-slot="radio-group-indicator"
        className="we:relative we:flex we:items-center we:justify-center"
      >
        <CircleIcon className="we:absolute we:top-1/2 we:left-1/2 we:size-2 we:-translate-x-1/2 we:-translate-y-1/2 we:fill-primary" />
      </RadioGroupPrimitive.Indicator>
    </RadioGroupPrimitive.Item>
  );
}

export { RadioGroup, RadioGroupItem };
