import type { WindowResizeDirection, WindowResizeHandler } from "@/hooks/use-window-resize";
import { cn } from "@/lib/utils";

const handles = [
  ["n", "we:inset-x-[10px] we:top-0 we:h-[5px] we:cursor-ns-resize"],
  ["s", "we:inset-x-[10px] we:bottom-0 we:h-[5px] we:cursor-ns-resize"],
  ["w", "we:inset-y-[10px] we:left-0 we:w-[5px] we:cursor-ew-resize"],
  ["e", "we:inset-y-[10px] we:right-0 we:w-[5px] we:cursor-ew-resize"],
  ["nw", "we:top-0 we:left-0 we:size-[10px] we:cursor-nwse-resize"],
  ["ne", "we:top-0 we:right-0 we:size-[10px] we:cursor-nesw-resize"],
  ["sw", "we:bottom-0 we:left-0 we:size-[10px] we:cursor-nesw-resize"],
  ["se", "we:right-0 we:bottom-0 we:size-[10px] we:cursor-nwse-resize"],
] as const satisfies ReadonlyArray<readonly [WindowResizeDirection, string]>;

export function WindowResizeHandles({
  onResizePointerDown,
}: { onResizePointerDown: WindowResizeHandler }) {
  return handles.map(([direction, className]) => (
    <div
      key={direction}
      aria-hidden="true"
      data-slot="win-window-resize-handle"
      data-direction={direction}
      className={cn("we:absolute we:z-20 we:touch-none we:select-none", className)}
      onPointerDown={(event) => onResizePointerDown(event, direction)}
    />
  ));
}
