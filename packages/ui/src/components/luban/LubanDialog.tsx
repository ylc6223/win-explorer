import { Dialog, DialogClose, DialogPortal, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { DismissRegular } from "@fluentui/react-icons";
import { Dialog as DialogPrimitive } from "radix-ui";
import type * as React from "react";
import { useLubanPortalContext } from "./LubanPortalContext";

export const LubanDialog = Dialog;
export const LubanDialogTrigger = DialogTrigger;
export const LubanDialogClose = DialogClose;

export interface LubanDialogContentProps
  extends React.ComponentProps<typeof DialogPrimitive.Content> {
  /** 显式覆盖 Portal 挂载容器；省略时自动读取 `LubanPortalProvider` */
  portalContainer?: HTMLElement | null;
}

/**
 * LUBAN 风格弹窗容器（挂载在 `.le-root` 作用域内，白底、8px 圆角、双层投影）
 */
export function LubanDialogContent({
  className,
  children,
  portalContainer,
  ...props
}: LubanDialogContentProps) {
  const { container: defaultContainer, theme } = useLubanPortalContext();
  const container = portalContainer !== undefined ? portalContainer : defaultContainer;

  return (
    <DialogPortal container={container ?? undefined}>
      <DialogPrimitive.Overlay
        data-slot="luban-dialog-overlay"
        data-theme={theme}
        className="le-root le:fixed le:inset-0 le:z-50 le:bg-luban-smoke"
      />
      <DialogPrimitive.Content
        data-slot="luban-dialog-content"
        data-theme={theme}
        className={cn(
          "le-root le:pointer-events-auto le:fixed le:top-1/2 le:left-1/2 le:z-50 le:flex le:max-h-[calc(100%-2rem)] le:w-[min(600px,calc(100%-2rem))] le:-translate-x-1/2 le:-translate-y-1/2 le:flex-col le:overflow-hidden le:rounded-luban-8 le:border le:border-solid le:border-luban-divider le:bg-luban-content le:text-luban-primary le:shadow-luban-popup le:outline-none",
          className
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

export interface LubanDialogHeaderProps extends React.ComponentProps<"div"> {
  /** 是否在右上角显示关闭按钮（默认显示） */
  showCloseButton?: boolean;
}

/** 弹窗头部栏（对齐 Figma 44px 高与底部分隔线） */
export function LubanDialogHeader({
  className,
  children,
  showCloseButton = true,
  ...props
}: LubanDialogHeaderProps) {
  return (
    <div
      data-slot="luban-dialog-header"
      className={cn(
        "le:flex le:h-[var(--luban-size-44)] le:shrink-0 le:items-center le:justify-between le:gap-3 le:border-0 le:border-b le:border-solid le:border-luban-divider le:bg-luban-content le:px-4",
        className
      )}
      {...props}
    >
      <div className="le:flex le:min-w-0 le:flex-1 le:items-center le:gap-2">{children}</div>
      {showCloseButton && (
        <DialogClose
          aria-label="关闭弹窗"
          className="le-focus-ring le:flex le:size-6 le:shrink-0 le:cursor-pointer le:items-center le:justify-center le:rounded-luban-6 le:border-0 le:bg-transparent le:p-0 le:text-luban-secondary le:transition-colors le:hover:bg-luban-hover le:hover:text-luban-primary"
        >
          <DismissRegular className="le:size-4" />
        </DialogClose>
      )}
    </div>
  );
}

/** 弹窗标题 */
export function LubanDialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="luban-dialog-title"
      className={cn(
        "le:m-0 le:truncate le:text-[12px] le:leading-4 le:font-medium le:text-luban-primary",
        className
      )}
      {...props}
    />
  );
}

/** 弹窗说明文案 */
export function LubanDialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="luban-dialog-description"
      className={cn("le:m-0 le:text-[12px] le:leading-4 le:text-luban-secondary", className)}
      {...props}
    />
  );
}

/** 弹窗主体内容区 */
export function LubanDialogBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="luban-dialog-body"
      className={cn(
        "le-scroll le:flex le:min-h-0 le:flex-1 le:flex-col le:gap-3 le:overflow-y-auto le:p-4",
        className
      )}
      {...props}
    />
  );
}

/** 弹窗底部操作栏（右对齐按钮组） */
export function LubanDialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="luban-dialog-footer"
      className={cn(
        "le:flex le:shrink-0 le:items-center le:justify-end le:gap-3 le:bg-luban-content le:px-4 le:pt-2 le:pb-3",
        className
      )}
      {...props}
    />
  );
}
