import {
  ContextMenu,
  ContextMenuGroup,
  ContextMenuPortal,
  ContextMenuRadioGroup,
  ContextMenuSub,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { cn } from "@/lib/utils";
import { ChevronRightRegular } from "@fluentui/react-icons";
import { ContextMenu as ContextMenuPrimitive } from "radix-ui";
import type * as React from "react";
import { useWinPortalContext } from "./WinPortalContext";

export function WinContextMenu({
  modal = false,
  ...props
}: React.ComponentProps<typeof ContextMenu>) {
  return <ContextMenu modal={modal} {...props} />;
}
export const WinContextMenuTrigger = ContextMenuTrigger;
export const WinContextMenuGroup = ContextMenuGroup;
export const WinContextMenuSub = ContextMenuSub;
export const WinContextMenuRadioGroup = ContextMenuRadioGroup;

export interface WinContextMenuContentProps
  extends React.ComponentProps<typeof ContextMenuPrimitive.Content> {
  /** 显式覆盖 Portal 挂载容器；省略时自动读取 `WinPortalProvider` */
  portalContainer?: HTMLElement | null;
}

/** Win11 24H2 风格右键菜单浮层（8px 圆角、亚克力背景、视口防溢出） */
export function WinContextMenuContent({
  className,
  collisionPadding = 8,
  collisionBoundary,
  portalContainer,
  ...props
}: WinContextMenuContentProps) {
  const { container: defaultContainer, theme } = useWinPortalContext();
  const container = portalContainer !== undefined ? portalContainer : defaultContainer;

  return (
    <ContextMenuPortal container={container ?? undefined}>
      <ContextMenuPrimitive.Content
        data-slot="win-context-menu-content"
        data-theme={theme}
        collisionPadding={collisionPadding}
        collisionBoundary={collisionBoundary ?? container ?? undefined}
        className={cn(
          "we-root we:pointer-events-auto we:z-50 we:max-h-(--radix-context-menu-content-available-height) we:min-w-[216px] we:overflow-x-hidden we:overflow-y-auto we:rounded-we-overlay we:border we:border-we-border-flyout we:bg-we-flyout we:p-(--we-menu-padding) we:text-we-primary we:shadow-we-flyout we:backdrop-blur-xl we:outline-none we:select-none",
          "we:data-[state=open]:animate-in we:data-[state=open]:fade-in-0 we:data-[state=open]:zoom-in-95",
          "we:data-[state=closed]:animate-out we:data-[state=closed]:fade-out-0 we:data-[state=closed]:zoom-out-95",
          className
        )}
        {...props}
      />
    </ContextMenuPortal>
  );
}

/** Win11 右键菜单顶部横向快捷操作栏容器（剪切/复制/重命名/删除或粘贴） */
export function WinContextMenuQuickActions({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="win-context-menu-quick-actions"
      className={cn("we:flex we:items-center we:gap-0.5 we:px-0.5 we:py-0.5", className)}
      {...props}
    />
  );
}

export interface WinContextMenuQuickActionProps
  extends Omit<React.ComponentProps<typeof ContextMenuPrimitive.Item>, "children"> {
  /** 上方 16px 图标 */
  icon: React.ReactNode;
  /** 下方短标签（如“剪切”“复制”） */
  label: string;
}

/** Win11 右键菜单顶部快捷操作按钮（图标在上、标签在下，点击后自动关闭菜单） */
export function WinContextMenuQuickAction({
  className,
  icon,
  label,
  ...props
}: WinContextMenuQuickActionProps) {
  return (
    <ContextMenuPrimitive.Item
      data-slot="win-context-menu-quick-action"
      title={label}
      className={cn(
        "we:flex we:h-[46px] we:min-w-[46px] we:flex-1 we:cursor-default we:flex-col we:items-center we:justify-center we:gap-1 we:rounded-we-control we:px-1.5 we:text-we-primary we:outline-none we:select-none",
        "we:transition-colors we:duration-75 we:focus:bg-we-subtle-hover we:active:bg-we-subtle-active",
        "we:data-[disabled]:pointer-events-none we:data-[disabled]:text-we-disabled",
        className
      )}
      {...props}
    >
      <span className="we:flex we:size-4 we:items-center we:justify-center we:[&_svg]:size-4">
        {icon}
      </span>
      <span className="we:text-[11px] we:leading-none">{label}</span>
    </ContextMenuPrimitive.Item>
  );
}

export interface WinContextMenuItemProps
  extends React.ComponentProps<typeof ContextMenuPrimitive.Item> {
  /** 左侧 16px 图标插槽（传入 null 时仍保留对齐占位） */
  icon?: React.ReactNode;
  /** 右侧快捷键提示文本 */
  shortcut?: string;
}

/** Win11 右键菜单项 */
export function WinContextMenuItem({
  className,
  icon,
  shortcut,
  children,
  ...props
}: WinContextMenuItemProps) {
  return (
    <ContextMenuPrimitive.Item
      data-slot="win-context-menu-item"
      className={cn(
        "we:relative we:flex we:h-(--we-menu-item-height) we:cursor-default we:items-center we:gap-2.5 we:rounded-we-control we:px-2.5 we:text-(length:--we-font-body-compact) we:text-we-primary we:outline-none we:select-none",
        "we:transition-colors we:duration-75 we:focus:bg-we-subtle-hover we:active:bg-we-subtle-active",
        "we:data-[disabled]:pointer-events-none we:data-[disabled]:text-we-disabled",
        className
      )}
      {...props}
    >
      {icon !== undefined && (
        <span className="we:flex we:size-4 we:shrink-0 we:items-center we:justify-center we:[&_svg]:size-4">
          {icon}
        </span>
      )}
      <span className="we:min-w-0 we:flex-1 we:truncate">{children}</span>
      {shortcut && (
        <span className="we:ml-4 we:shrink-0 we:text-(length:--we-font-caption) we:text-we-tertiary">
          {shortcut}
        </span>
      )}
    </ContextMenuPrimitive.Item>
  );
}

export interface WinContextMenuRadioItemProps
  extends React.ComponentProps<typeof ContextMenuPrimitive.RadioItem> {
  icon?: React.ReactNode;
}

/** Win11 右键菜单单选项 */
export function WinContextMenuRadioItem({
  className,
  icon,
  children,
  ...props
}: WinContextMenuRadioItemProps) {
  return (
    <ContextMenuPrimitive.RadioItem
      data-slot="win-context-menu-radio-item"
      className={cn(
        "we:relative we:flex we:h-(--we-menu-item-height) we:cursor-default we:items-center we:gap-2 we:rounded-we-control we:pr-2.5 we:pl-7 we:text-(length:--we-font-body-compact) we:text-we-primary we:outline-none we:select-none",
        "we:transition-colors we:duration-75 we:focus:bg-we-subtle-hover we:active:bg-we-subtle-active",
        "we:data-[disabled]:pointer-events-none we:data-[disabled]:text-we-disabled",
        className
      )}
      {...props}
    >
      <span className="we:pointer-events-none we:absolute we:left-2.5 we:flex we:size-3.5 we:items-center we:justify-center">
        <ContextMenuPrimitive.ItemIndicator>
          <span className="we:block we:size-1.5 we:rounded-full we:bg-we-primary" />
        </ContextMenuPrimitive.ItemIndicator>
      </span>
      {icon !== undefined && (
        <span className="we:flex we:size-4 we:shrink-0 we:items-center we:justify-center we:[&_svg]:size-4">
          {icon}
        </span>
      )}
      <span className="we:min-w-0 we:flex-1 we:truncate">{children}</span>
    </ContextMenuPrimitive.RadioItem>
  );
}

export interface WinContextMenuSubTriggerProps
  extends React.ComponentProps<typeof ContextMenuPrimitive.SubTrigger> {
  icon?: React.ReactNode;
}

/** Win11 右键菜单二级子菜单触发项 */
export function WinContextMenuSubTrigger({
  className,
  icon,
  children,
  ...props
}: WinContextMenuSubTriggerProps) {
  return (
    <ContextMenuPrimitive.SubTrigger
      data-slot="win-context-menu-sub-trigger"
      className={cn(
        "we:relative we:flex we:h-(--we-menu-item-height) we:cursor-default we:items-center we:gap-2.5 we:rounded-we-control we:px-2.5 we:text-(length:--we-font-body-compact) we:text-we-primary we:outline-none we:select-none",
        "we:transition-colors we:duration-75 we:focus:bg-we-subtle-hover we:data-[state=open]:bg-we-subtle-hover",
        "we:data-[disabled]:pointer-events-none we:data-[disabled]:text-we-disabled",
        className
      )}
      {...props}
    >
      {icon !== undefined && (
        <span className="we:flex we:size-4 we:shrink-0 we:items-center we:justify-center we:[&_svg]:size-4">
          {icon}
        </span>
      )}
      <span className="we:min-w-0 we:flex-1 we:truncate">{children}</span>
      <ChevronRightRegular className="we:ml-3 we:size-3.5 we:shrink-0 we:text-we-secondary" />
    </ContextMenuPrimitive.SubTrigger>
  );
}

export interface WinContextMenuSubContentProps
  extends React.ComponentProps<typeof ContextMenuPrimitive.SubContent> {
  portalContainer?: HTMLElement | null;
}

/** Win11 右键菜单二级子菜单浮层 */
export function WinContextMenuSubContent({
  className,
  sideOffset = -2,
  collisionPadding = 8,
  collisionBoundary,
  portalContainer,
  ...props
}: WinContextMenuSubContentProps) {
  const { container: defaultContainer, theme } = useWinPortalContext();
  const container = portalContainer !== undefined ? portalContainer : defaultContainer;

  return (
    <ContextMenuPortal container={container ?? undefined}>
      <ContextMenuPrimitive.SubContent
        data-slot="win-context-menu-sub-content"
        data-theme={theme}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        collisionBoundary={collisionBoundary ?? container ?? undefined}
        className={cn(
          "we-root we:pointer-events-auto we:z-50 we:max-h-(--radix-context-menu-content-available-height) we:min-w-[168px] we:overflow-x-hidden we:overflow-y-auto we:rounded-we-overlay we:border we:border-we-border-flyout we:bg-we-flyout we:p-(--we-menu-padding) we:text-we-primary we:shadow-we-flyout we:backdrop-blur-xl we:outline-none we:select-none",
          "we:data-[state=open]:animate-in we:data-[state=open]:fade-in-0 we:data-[state=open]:zoom-in-95",
          "we:data-[state=closed]:animate-out we:data-[state=closed]:fade-out-0 we:data-[state=closed]:zoom-out-95",
          className
        )}
        {...props}
      />
    </ContextMenuPortal>
  );
}

/** Win11 右键菜单分组分割线 */
export function WinContextMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.Separator>) {
  return (
    <ContextMenuPrimitive.Separator
      data-slot="win-context-menu-separator"
      className={cn(
        "we:-mx-(--we-menu-padding) we:my-1 we:h-(--we-menu-separator-height) we:bg-we-border-divider",
        className
      )}
      {...props}
    />
  );
}
