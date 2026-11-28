import { cn } from "@/lib/utils";
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import * as React from "react";
import { type DayButton, DayPicker, getDefaultClassNames } from "react-day-picker";

import { Button, buttonVariants } from "@/components/ui/button";

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  captionLayout = "label",
  buttonVariant = "ghost",
  formatters,
  components,
  ...props
}: React.ComponentProps<typeof DayPicker> & {
  buttonVariant?: React.ComponentProps<typeof Button>["variant"];
}) {
  const defaultClassNames = getDefaultClassNames();

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn(
        "we:group/calendar we:bg-background we:p-3 we:[--cell-size:--spacing(8)] we:[[data-slot=card-content]_&]:bg-transparent we:[[data-slot=popover-content]_&]:bg-transparent",
        String.raw`rtl:**:[.rdp-button\_next>svg]:rotate-180`,
        String.raw`rtl:**:[.rdp-button\_previous>svg]:rotate-180`,
        className
      )}
      captionLayout={captionLayout}
      formatters={{
        formatMonthDropdown: (date) => date.toLocaleString("default", { month: "short" }),
        ...formatters,
      }}
      classNames={{
        root: cn("we:w-fit", defaultClassNames.root),
        months: cn(
          "we:relative we:flex we:flex-col we:gap-4 we:md:flex-row",
          defaultClassNames.months
        ),
        month: cn("we:flex we:w-full we:flex-col we:gap-4", defaultClassNames.month),
        nav: cn(
          "we:absolute we:inset-x-0 we:top-0 we:flex we:w-full we:items-center we:justify-between we:gap-1",
          defaultClassNames.nav
        ),
        button_previous: cn(
          buttonVariants({ variant: buttonVariant }),
          "we:size-(--cell-size) we:p-0 we:select-none we:aria-disabled:opacity-50",
          defaultClassNames.button_previous
        ),
        button_next: cn(
          buttonVariants({ variant: buttonVariant }),
          "we:size-(--cell-size) we:p-0 we:select-none we:aria-disabled:opacity-50",
          defaultClassNames.button_next
        ),
        month_caption: cn(
          "we:flex we:h-(--cell-size) we:w-full we:items-center we:justify-center we:px-(--cell-size)",
          defaultClassNames.month_caption
        ),
        dropdowns: cn(
          "we:flex we:h-(--cell-size) we:w-full we:items-center we:justify-center we:gap-1.5 we:text-sm we:font-medium",
          defaultClassNames.dropdowns
        ),
        dropdown_root: cn(
          "we:relative we:rounded-md we:border we:border-input we:shadow-xs we:has-focus:border-ring we:has-focus:ring-[3px] we:has-focus:ring-ring/50",
          defaultClassNames.dropdown_root
        ),
        dropdown: cn(
          "we:absolute we:inset-0 we:bg-popover we:opacity-0",
          defaultClassNames.dropdown
        ),
        caption_label: cn(
          "we:font-medium we:select-none",
          captionLayout === "label"
            ? "we:text-sm"
            : "we:flex we:h-8 we:items-center we:gap-1 we:rounded-md we:pr-1 we:pl-2 we:text-sm we:[&>svg]:size-3.5 we:[&>svg]:text-muted-foreground",
          defaultClassNames.caption_label
        ),
        month_grid: cn("we:w-full we:border-collapse", defaultClassNames.month_grid),
        weekdays: cn("we:flex", defaultClassNames.weekdays),
        weekday: cn(
          "we:flex-1 we:rounded-md we:text-[0.8rem] we:font-normal we:text-muted-foreground we:select-none",
          defaultClassNames.weekday
        ),
        week: cn("we:mt-2 we:flex we:w-full", defaultClassNames.week),
        week_number_header: cn(
          "we:w-(--cell-size) we:select-none",
          defaultClassNames.week_number_header
        ),
        week_number: cn(
          "we:text-[0.8rem] we:text-muted-foreground we:select-none",
          defaultClassNames.week_number
        ),
        day: cn(
          "we:group/day we:relative we:aspect-square we:h-full we:w-full we:p-0 we:text-center we:select-none we:[&:last-child[data-selected=true]_button]:rounded-r-md",
          props.showWeekNumber
            ? "we:[&:nth-child(2)[data-selected=true]_button]:rounded-l-md"
            : "we:[&:first-child[data-selected=true]_button]:rounded-l-md",
          defaultClassNames.day
        ),
        range_start: cn("we:rounded-l-md we:bg-accent", defaultClassNames.range_start),
        range_middle: cn("we:rounded-none", defaultClassNames.range_middle),
        range_end: cn("we:rounded-r-md we:bg-accent", defaultClassNames.range_end),
        today: cn(
          "we:rounded-md we:bg-accent we:text-accent-foreground we:data-[selected=true]:rounded-none",
          defaultClassNames.today
        ),
        outside: cn(
          "we:text-muted-foreground we:aria-selected:text-muted-foreground",
          defaultClassNames.outside
        ),
        disabled: cn("we:text-muted-foreground we:opacity-50", defaultClassNames.disabled),
        hidden: cn("we:invisible", defaultClassNames.hidden),
        ...classNames,
      }}
      components={{
        Root: ({ className, rootRef, ...props }) => {
          return <div data-slot="calendar" ref={rootRef} className={cn(className)} {...props} />;
        },
        Chevron: ({ className, orientation, ...props }) => {
          if (orientation === "left") {
            return <ChevronLeftIcon className={cn("we:size-4", className)} {...props} />;
          }

          if (orientation === "right") {
            return <ChevronRightIcon className={cn("we:size-4", className)} {...props} />;
          }

          return <ChevronDownIcon className={cn("we:size-4", className)} {...props} />;
        },
        DayButton: CalendarDayButton,
        WeekNumber: ({ children, ...props }) => {
          return (
            <td {...props}>
              <div className="we:flex we:size-(--cell-size) we:items-center we:justify-center we:text-center">
                {children}
              </div>
            </td>
          );
        },
        ...components,
      }}
      {...props}
    />
  );
}

function CalendarDayButton({
  className,
  day,
  modifiers,
  ...props
}: React.ComponentProps<typeof DayButton>) {
  const defaultClassNames = getDefaultClassNames();

  const ref = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    if (modifiers.focused) ref.current?.focus();
  }, [modifiers.focused]);

  return (
    <Button
      ref={ref}
      variant="ghost"
      size="icon"
      data-day={day.date.toLocaleDateString()}
      data-selected-single={
        modifiers.selected &&
        !modifiers.range_start &&
        !modifiers.range_end &&
        !modifiers.range_middle
      }
      data-range-start={modifiers.range_start}
      data-range-end={modifiers.range_end}
      data-range-middle={modifiers.range_middle}
      className={cn(
        "we:flex we:aspect-square we:size-auto we:w-full we:min-w-(--cell-size) we:flex-col we:gap-1 we:leading-none we:font-normal we:group-data-[focused=true]/day:relative we:group-data-[focused=true]/day:z-10 we:group-data-[focused=true]/day:border-ring we:group-data-[focused=true]/day:ring-[3px] we:group-data-[focused=true]/day:ring-ring/50 we:data-[range-end=true]:rounded-md we:data-[range-end=true]:rounded-r-md we:data-[range-end=true]:bg-primary we:data-[range-end=true]:text-primary-foreground we:data-[range-middle=true]:rounded-none we:data-[range-middle=true]:bg-accent we:data-[range-middle=true]:text-accent-foreground we:data-[range-start=true]:rounded-md we:data-[range-start=true]:rounded-l-md we:data-[range-start=true]:bg-primary we:data-[range-start=true]:text-primary-foreground we:data-[selected-single=true]:bg-primary we:data-[selected-single=true]:text-primary-foreground we:dark:hover:text-accent-foreground we:[&>span]:text-xs we:[&>span]:opacity-70",
        defaultClassNames.day,
        className
      )}
      {...props}
    />
  );
}

export { Calendar, CalendarDayButton };
