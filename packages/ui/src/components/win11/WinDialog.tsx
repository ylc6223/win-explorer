import { Dialog, DialogClose, DialogPortal, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Dialog as DialogPrimitive } from "radix-ui";
import type * as React from "react";
import { useWinPortalContext } from "./WinPortalContext";

export const WinDialog = Dialog;
export const WinDialogTrigger = DialogTrigger;
export const WinDialogClose = DialogClose;

export interface WinDialogContentProps
  extends React.ComponentProps<typeof DialogPrimitive.Content> {
  /** 显式覆盖 Portal 挂载容器；省略时自动读取 `WinPortalProvider` */
  portalContainer?: HTMLElement | null;
}

/** Win11 ContentDialog 风格弹窗容器（挂载于 `.we-root` 内以保持主题隔离） */
export function WinDialogContent({
  className,
  children,
  portalContainer,
  ...props
}: WinDialogContentProps) {
  const { container: defaultContainer, theme } = useWinPortalContext();
  const container = portalContainer !== undefined ? portalContainer : defaultContainer;

  return (
    <DialogPortal container={container ?? undefined}>
      <DialogPrimitive.Overlay
        data-slot="win-dialog-overlay"
        data-theme={theme}
        className={cn(
          "we-root we:fixed we:inset-0 we:z-50 we:bg-we-smoke",
          "we:data-[state=open]:animate-in we:data-[state=open]:fade-in-0",
          "we:data-[state=closed]:animate-out we:data-[state=closed]:fade-out-0"
        )}
      />
      <DialogPrimitive.Content
        data-slot="win-dialog-content"
        data-theme={theme}
        className={cn(
          "we-root we:pointer-events-auto we:fixed we:top-1/2 we:left-1/2 we:z-50 we:flex we:max-h-[calc(100%-2rem)] we:w-[min(440px,calc(100%-2rem))] we:-translate-x-1/2 we:-translate-y-1/2 we:flex-col we:overflow-hidden we:rounded-we-overlay we:border we:border-we-border-flyout we:bg-we-elevated we:text-we-primary we:shadow-we-dialog we:outline-none",
          "we:data-[state=open]:animate-in we:data-[state=open]:fade-in-0 we:data-[state=open]:zoom-in-95",
          "we:data-[state=closed]:animate-out we:data-[state=closed]:fade-out-0 we:data-[state=closed]:zoom-out-95",
          className
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

/** 弹窗主体内容区 */
export function WinDialogBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="win-dialog-body"
      className={cn(
        "we-scroll we:flex we:min-h-0 we:flex-1 we:flex-col we:gap-3 we:overflow-y-auto we:px-6 we:pt-5 we:pb-5",
        className
      )}
      {...props}
    />
  );
}

/** 弹窗标题 */
export function WinDialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="win-dialog-title"
      className={cn(
        "we:m-0 we:text-(length:--we-font-body-large) we:leading-(--we-leading-body-large) we:font-semibold we:text-we-primary",
        className
      )}
      {...props}
    />
  );
}

/** 弹窗正文说明 */
export function WinDialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="win-dialog-description"
      className={cn(
        "we:m-0 we:text-(length:--we-font-body-compact) we:leading-(--we-leading-body-compact) we:text-we-secondary",
        className
      )}
      {...props}
    />
  );
}

/** 弹窗底部操作栏（Win11 ContentDialog 灰底分栏样式） */
export function WinDialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="win-dialog-footer"
      className={cn(
        "we:flex we:items-center we:justify-end we:gap-2 we:border-t we:border-we-border-divider we:bg-we-canvas we:px-6 we:py-4",
        className
      )}
      {...props}
    />
  );
}
