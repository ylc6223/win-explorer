"use client";

import { cn } from "@/lib/utils";
import { GripVerticalIcon } from "lucide-react";
import * as ResizablePrimitive from "react-resizable-panels";

function ResizablePanelGroup({ className, ...props }: ResizablePrimitive.GroupProps) {
  return (
    <ResizablePrimitive.Group
      data-slot="resizable-panel-group"
      className={cn(
        "we:flex we:h-full we:w-full we:aria-[orientation=vertical]:flex-col",
        className
      )}
      {...props}
    />
  );
}

function ResizablePanel({ ...props }: ResizablePrimitive.PanelProps) {
  return <ResizablePrimitive.Panel data-slot="resizable-panel" {...props} />;
}

function ResizableHandle({
  withHandle,
  className,
  ...props
}: ResizablePrimitive.SeparatorProps & {
  withHandle?: boolean;
}) {
  return (
    <ResizablePrimitive.Separator
      data-slot="resizable-handle"
      className={cn(
        "we:relative we:flex we:w-px we:items-center we:justify-center we:bg-border we:after:absolute we:after:inset-y-0 we:after:left-1/2 we:after:w-1 we:after:-translate-x-1/2 we:focus-visible:ring-1 we:focus-visible:ring-ring we:focus-visible:ring-offset-1 we:focus-visible:outline-hidden we:aria-[orientation=horizontal]:h-px we:aria-[orientation=horizontal]:w-full we:aria-[orientation=horizontal]:after:left-0 we:aria-[orientation=horizontal]:after:h-1 we:aria-[orientation=horizontal]:after:w-full we:aria-[orientation=horizontal]:after:translate-x-0 we:aria-[orientation=horizontal]:after:-translate-y-1/2 we:[&[aria-orientation=horizontal]>div]:rotate-90",
        className
      )}
      {...props}
    >
      {withHandle && (
        <div className="we:z-10 we:flex we:h-4 we:w-3 we:items-center we:justify-center we:rounded-xs we:border we:bg-border">
          <GripVerticalIcon className="we:size-2.5" />
        </div>
      )}
    </ResizablePrimitive.Separator>
  );
}

export { ResizableHandle, ResizablePanel, ResizablePanelGroup };
