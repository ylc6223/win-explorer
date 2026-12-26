import { cn } from "@/lib/utils";
import {
  CheckmarkCircleFilled,
  DismissRegular,
  ErrorCircleFilled,
  InfoFilled,
  WarningFilled,
} from "@fluentui/react-icons";
import type * as React from "react";

export type LubanToastTone = "info" | "success" | "warning" | "error";

export interface LubanToastMessage {
  id: string;
  tone: LubanToastTone;
  message: string;
}

const TONE_CLASSES: Record<LubanToastTone, string> = {
  info: "le:border-luban-divider le:bg-luban-content le:text-luban-primary",
  success: "le:border-luban-divider le:bg-luban-success-bg le:text-luban-primary",
  warning: "le:border-luban-divider le:bg-luban-warning-bg le:text-luban-primary",
  error: "le:border-luban-divider le:bg-luban-danger-bg le:text-luban-primary",
};

function LubanToastIcon({ tone }: { tone: LubanToastTone }) {
  switch (tone) {
    case "success":
      return <CheckmarkCircleFilled className="le:size-4 le:shrink-0 le:text-luban-success" />;
    case "warning":
      return <WarningFilled className="le:size-4 le:shrink-0 le:text-luban-warning" />;
    case "error":
      return <ErrorCircleFilled className="le:size-4 le:shrink-0 le:text-luban-danger" />;
    default:
      return <InfoFilled className="le:size-4 le:shrink-0 le:text-luban-accent" />;
  }
}

export interface LubanToastViewportProps extends React.ComponentProps<"div"> {
  items: readonly LubanToastMessage[];
  onDismiss: (id: string) => void;
}

/**
 * 渲染在 `.le-root` 作用域内的通用轻提示容器（不挂载到全局 `document.body`，业务层可通过 `className` 调整位置）。
 */
export function LubanToastViewport({
  items,
  onDismiss,
  className,
  ...props
}: LubanToastViewportProps) {
  if (items.length === 0) return null;

  return (
    <div
      data-slot="luban-toast-viewport"
      className={cn(
        "le:pointer-events-none le:absolute le:right-4 le:bottom-4 le:left-4 le:z-40 le:flex le:flex-col le:items-center le:gap-2",
        className
      )}
      {...props}
    >
      {items.map((item) => (
        <div
          key={item.id}
          role={item.tone === "error" ? "alert" : "status"}
          data-slot="luban-toast-item"
          data-tone={item.tone}
          className={cn(
            "le:pointer-events-auto le:flex le:max-w-[440px] le:items-center le:gap-2.5 le:rounded-luban-8 le:border le:border-solid le:px-3.5 le:py-2 le:text-[12px] le:leading-4 le:shadow-luban-popup",
            TONE_CLASSES[item.tone]
          )}
        >
          <LubanToastIcon tone={item.tone} />
          <span className="le:min-w-0 le:flex-1 le:break-words">{item.message}</span>
          <button
            type="button"
            aria-label="关闭提示"
            onClick={() => onDismiss(item.id)}
            className="le-focus-ring le:flex le:size-6 le:shrink-0 le:cursor-pointer le:items-center le:justify-center le:rounded-luban-6 le:border-0 le:bg-transparent le:p-0 le:text-luban-secondary le:transition-colors le:hover:bg-luban-hover le:hover:text-luban-primary"
          >
            <DismissRegular className="le:size-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
