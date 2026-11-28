import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("we:animate-pulse we:rounded-md we:bg-accent", className)}
      {...props}
    />
  );
}

export { Skeleton };
