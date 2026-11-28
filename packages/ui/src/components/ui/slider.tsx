import { cn } from "@/lib/utils";
import { Slider as SliderPrimitive } from "radix-ui";
import * as React from "react";

function Slider({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  ...props
}: React.ComponentProps<typeof SliderPrimitive.Root>) {
  const _values = React.useMemo(
    () => (Array.isArray(value) ? value : Array.isArray(defaultValue) ? defaultValue : [min, max]),
    [value, defaultValue, min, max]
  );

  return (
    <SliderPrimitive.Root
      data-slot="slider"
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      className={cn(
        "we:relative we:flex we:w-full we:touch-none we:items-center we:select-none we:data-[disabled]:opacity-50 we:data-[orientation=vertical]:h-full we:data-[orientation=vertical]:min-h-44 we:data-[orientation=vertical]:w-auto we:data-[orientation=vertical]:flex-col",
        className
      )}
      {...props}
    >
      <SliderPrimitive.Track
        data-slot="slider-track"
        className={cn(
          "we:relative we:grow we:overflow-hidden we:rounded-full we:bg-muted we:data-[orientation=horizontal]:h-1.5 we:data-[orientation=horizontal]:w-full we:data-[orientation=vertical]:h-full we:data-[orientation=vertical]:w-1.5"
        )}
      >
        <SliderPrimitive.Range
          data-slot="slider-range"
          className={cn(
            "we:absolute we:bg-primary we:data-[orientation=horizontal]:h-full we:data-[orientation=vertical]:w-full"
          )}
        />
      </SliderPrimitive.Track>
      {Array.from({ length: _values.length }, (_, index) => (
        <SliderPrimitive.Thumb
          data-slot="slider-thumb"
          key={index}
          className="we:block we:size-4 we:shrink-0 we:rounded-full we:border we:border-primary we:bg-white we:shadow-sm we:ring-ring/50 we:transition-[color,box-shadow] we:hover:ring-4 we:focus-visible:ring-4 we:focus-visible:outline-hidden we:disabled:pointer-events-none we:disabled:opacity-50"
        />
      ))}
    </SliderPrimitive.Root>
  );
}

export { Slider };
