import { cn } from "@/lib/utils";
import {
  CheckmarkCircleFilled,
  DismissRegular,
  ErrorCircleFilled,
  InfoFilled,
  WarningFilled,
} from "@fluentui/react-icons";
import type * as React from "react";

export type WinToastTone = "info" | "success" | "warning" | "error";

export interface WinToastMessage {
  id: string;
  tone: WinToastTone;
  message: string;
}

const TONE_CLASS: Record<WinToastTone, string> = {
  info: "we:border-we-border-flyout we:bg-we-elevated we:text-we-primary",
  success: "we:border-we-border-flyout we:bg-we-success-bg we:text-we-primary",
  warning: "we:border-we-border-flyout we:bg-we-caution-bg we:text-we-primary",
  error: "we:border-we-border-flyout we:bg-we-critical-bg we:text-we-primary",
};

function ToastIcon({ tone }: { tone: WinToastTone }) {
  switch (tone) {
    case "success":
      return <CheckmarkCircleFilled className="we:size-4 we:shrink-0 we:text-we-success" />;
    case "warning":
      return <WarningFilled className="we:size-4 we:shrink-0 we:text-we-caution" />;
    case "error":
      return <ErrorCircleFilled className="we:size-4 we:shrink-0 we:text-we-critical" />;
    default:
      return <InfoFilled className="we:size-4 we:shrink-0 we:text-we-accent" />;
  }
}

export interface WinToastViewportProps extends React.ComponentProps<"div"> {
  items: readonly WinToastMessage[];
  onDismiss: (id: string) => void;
}

/**
 * 挂载在组件容器内部的 Win11 轻提示列表（不污染宿主全局 `document.body`）。
 */
export function WinToastViewport({ items, onDismiss, className, ...props }: WinToastViewportProps) {
  if (items.length === 0) return null;

  return (
    <div
      data-slot="win-toast-viewport"
      className={cn(
        "we:pointer-events-none we:absolute we:right-4 we:bottom-9 we:left-4 we:z-40 we:flex we:flex-col we:items-center we:gap-2",
        className
      )}
      {...props}
    >
      {items.map((item) => (
        <div
          key={item.id}
          role={item.tone === "error" ? "alert" : "status"}
          data-slot="win-toast-item"
          data-tone={item.tone}
          className={cn(
            "we:pointer-events-auto we:flex we:max-w-[440px] we:items-center we:gap-2.5 we:rounded-we-overlay we:border we:px-3.5 we:py-2 we:text-(length:--we-font-body-compact) we:shadow-we-flyout",
            TONE_CLASS[item.tone]
          )}
        >
          <ToastIcon tone={item.tone} />
          <span className="we:min-w-0 we:flex-1 we:break-words">{item.message}</span>
          <button
            type="button"
            aria-label="关闭提示"
            onClick={() => onDismiss(item.id)}
            className="we:flex we:size-6 we:shrink-0 we:items-center we:justify-center we:rounded-we-control we:text-we-secondary we:transition-colors we:hover:bg-we-subtle-hover we:hover:text-we-primary"
          >
            <DismissRegular className="we:size-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
