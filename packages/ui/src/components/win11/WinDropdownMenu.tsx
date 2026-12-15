import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuSub,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { ChevronRightRegular } from "@fluentui/react-icons";
import { DropdownMenu as DropdownMenuPrimitive } from "radix-ui";
import type * as React from "react";
import { useWinPortalContext } from "./WinPortalContext";

export function WinDropdownMenu({
  modal = false,
  ...props
}: React.ComponentProps<typeof DropdownMenu>) {
  return <DropdownMenu modal={modal} {...props} />;
}
export const WinDropdownMenuTrigger = DropdownMenuTrigger;
export const WinDropdownMenuGroup = DropdownMenuGroup;
export const WinDropdownMenuSub = DropdownMenuSub;
export const WinDropdownMenuRadioGroup = DropdownMenuRadioGroup;

export interface WinDropdownMenuContentProps
  extends React.ComponentProps<typeof DropdownMenuPrimitive.Content> {
  /** 显式覆盖 Portal 挂载容器；省略时自动读取 `WinPortalProvider` */
  portalContainer?: HTMLElement | null;
}

/** Win11 24H2 风格下拉菜单浮层（8px 圆角、亚克力背景、微边框与阴影） */
export function WinDropdownMenuContent({
  className,
  sideOffset = 4,
  align = "start",
  collisionPadding = 8,
  collisionBoundary,
  portalContainer,
  ...props
}: WinDropdownMenuContentProps) {
  const { container: defaultContainer, theme } = useWinPortalContext();
  const container = portalContainer !== undefined ? portalContainer : defaultContainer;

  return (
    <DropdownMenuPortal container={container ?? undefined}>
      <DropdownMenuPrimitive.Content
        data-slot="win-dropdown-menu-content"
        data-theme={theme}
        sideOffset={sideOffset}
        align={align}
        collisionPadding={collisionPadding}
        collisionBoundary={collisionBoundary ?? container ?? undefined}
        className={cn(
          "we-root we:pointer-events-auto we:z-50 we:max-h-(--radix-dropdown-menu-content-available-height) we:min-w-[168px] we:overflow-x-hidden we:overflow-y-auto we:rounded-we-overlay we:border we:border-we-border-flyout we:bg-we-flyout we:p-(--we-menu-padding) we:text-we-primary we:shadow-we-flyout we:backdrop-blur-xl we:outline-none we:select-none",
          "we:data-[state=open]:animate-in we:data-[state=open]:fade-in-0 we:data-[state=open]:zoom-in-95",
          "we:data-[state=closed]:animate-out we:data-[state=closed]:fade-out-0 we:data-[state=closed]:zoom-out-95",
          className
        )}
        {...props}
      />
    </DropdownMenuPortal>
  );
}

export interface WinDropdownMenuItemProps
  extends React.ComponentProps<typeof DropdownMenuPrimitive.Item> {
  /** 左侧 16px 图标插槽 */
  icon?: React.ReactNode;
  /** 右侧快捷键提示文本 */
  shortcut?: string;
}

/** Win11 下拉菜单项 */
export function WinDropdownMenuItem({
  className,
  icon,
  shortcut,
  children,
  ...props
}: WinDropdownMenuItemProps) {
  return (
    <DropdownMenuPrimitive.Item
      data-slot="win-dropdown-menu-item"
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
    </DropdownMenuPrimitive.Item>
  );
}

export interface WinDropdownMenuRadioItemProps
  extends React.ComponentProps<typeof DropdownMenuPrimitive.RadioItem> {
  /** 左侧图标（可选） */
  icon?: React.ReactNode;
}

/** Win11 单选菜单项（左侧带小圆点指示器，用于排序与查看切换） */
export function WinDropdownMenuRadioItem({
  className,
  icon,
  children,
  ...props
}: WinDropdownMenuRadioItemProps) {
  return (
    <DropdownMenuPrimitive.RadioItem
      data-slot="win-dropdown-menu-radio-item"
      className={cn(
        "we:relative we:flex we:h-(--we-menu-item-height) we:cursor-default we:items-center we:gap-2 we:rounded-we-control we:pr-2.5 we:pl-7 we:text-(length:--we-font-body-compact) we:text-we-primary we:outline-none we:select-none",
        "we:transition-colors we:duration-75 we:focus:bg-we-subtle-hover we:active:bg-we-subtle-active",
        "we:data-[disabled]:pointer-events-none we:data-[disabled]:text-we-disabled",
        className
      )}
      {...props}
    >
      <span className="we:pointer-events-none we:absolute we:left-2.5 we:flex we:size-3.5 we:items-center we:justify-center">
        <DropdownMenuPrimitive.ItemIndicator>
          <span className="we:block we:size-1.5 we:rounded-full we:bg-we-primary" />
        </DropdownMenuPrimitive.ItemIndicator>
      </span>
      {icon !== undefined && (
        <span className="we:flex we:size-4 we:shrink-0 we:items-center we:justify-center we:[&_svg]:size-4">
          {icon}
        </span>
      )}
      <span className="we:min-w-0 we:flex-1 we:truncate">{children}</span>
    </DropdownMenuPrimitive.RadioItem>
  );
}

export interface WinDropdownMenuSubTriggerProps
  extends React.ComponentProps<typeof DropdownMenuPrimitive.SubTrigger> {
  icon?: React.ReactNode;
}

/** Win11 二级子菜单触发项 */
export function WinDropdownMenuSubTrigger({
  className,
  icon,
  children,
  ...props
}: WinDropdownMenuSubTriggerProps) {
  return (
    <DropdownMenuPrimitive.SubTrigger
      data-slot="win-dropdown-menu-sub-trigger"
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
    </DropdownMenuPrimitive.SubTrigger>
  );
}

export interface WinDropdownMenuSubContentProps
  extends React.ComponentProps<typeof DropdownMenuPrimitive.SubContent> {
  portalContainer?: HTMLElement | null;
}

/** Win11 二级子菜单浮层 */
export function WinDropdownMenuSubContent({
  className,
  sideOffset = -2,
  collisionPadding = 8,
  collisionBoundary,
  portalContainer,
  ...props
}: WinDropdownMenuSubContentProps) {
  const { container: defaultContainer, theme } = useWinPortalContext();
  const container = portalContainer !== undefined ? portalContainer : defaultContainer;

  return (
    <DropdownMenuPortal container={container ?? undefined}>
      <DropdownMenuPrimitive.SubContent
        data-slot="win-dropdown-menu-sub-content"
        data-theme={theme}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        collisionBoundary={collisionBoundary ?? container ?? undefined}
        className={cn(
          "we-root we:pointer-events-auto we:z-50 we:max-h-(--radix-dropdown-menu-content-available-height) we:min-w-[160px] we:overflow-x-hidden we:overflow-y-auto we:rounded-we-overlay we:border we:border-we-border-flyout we:bg-we-flyout we:p-(--we-menu-padding) we:text-we-primary we:shadow-we-flyout we:backdrop-blur-xl we:outline-none we:select-none",
          "we:data-[state=open]:animate-in we:data-[state=open]:fade-in-0 we:data-[state=open]:zoom-in-95",
          "we:data-[state=closed]:animate-out we:data-[state=closed]:fade-out-0 we:data-[state=closed]:zoom-out-95",
          className
        )}
        {...props}
      />
    </DropdownMenuPortal>
  );
}

/** Win11 下拉菜单分组分割线 */
export function WinDropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Separator>) {
  return (
    <DropdownMenuPrimitive.Separator
      data-slot="win-dropdown-menu-separator"
      className={cn(
        "we:-mx-(--we-menu-padding) we:my-1 we:h-(--we-menu-separator-height) we:bg-we-border-divider",
        className
      )}
      {...props}
    />
  );
}
