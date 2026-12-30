import {
  ContextMenu,
  ContextMenuGroup,
  ContextMenuPortal,
  ContextMenuRadioGroup,
  ContextMenuSub,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { cn } from "@/lib/utils";
import { ContextMenu as ContextMenuPrimitive } from "radix-ui";
import type * as React from "react";
import { LubanIcon } from "../../icons/luban";
import { useLubanPortalContext } from "./LubanPortalContext";

export const LubanContextMenu = ContextMenu;
export const LubanContextMenuTrigger = ContextMenuTrigger;
export const LubanContextMenuGroup = ContextMenuGroup;
export const LubanContextMenuSub = ContextMenuSub;
export const LubanContextMenuRadioGroup = ContextMenuRadioGroup;

export interface LubanContextMenuContentProps
  extends React.ComponentProps<typeof ContextMenuPrimitive.Content> {
  /** 是否内置默认 8px 内边距（顶部含通栏快捷条时传 false 避免双层内边距），默认 true */
  padded?: boolean;
  /** 显式覆盖 Portal 挂载容器；省略时自动读取 `LubanPortalProvider` */
  portalContainer?: HTMLElement | null;
}

/**
 * LUBAN 风格通用右键菜单浮层（白底、8px 圆角、#dddddd 描边、双层投影，挂载到 `.le-root` 内）
 */
export function LubanContextMenuContent({
  className,
  padded = true,
  collisionPadding = 8,
  collisionBoundary,
  portalContainer,
  ...props
}: LubanContextMenuContentProps) {
  const { container: defaultContainer, theme } = useLubanPortalContext();
  const container = portalContainer !== undefined ? portalContainer : defaultContainer;

  return (
    <ContextMenuPortal container={container ?? undefined}>
      <ContextMenuPrimitive.Content
        data-slot="luban-context-menu-content"
        data-theme={theme}
        collisionPadding={collisionPadding}
        collisionBoundary={collisionBoundary ?? container ?? undefined}
        className={cn(
          "le-root le:pointer-events-auto le:z-50 le:min-w-[180px] le:overflow-hidden le:rounded-luban-8 le:border le:border-solid le:border-luban-divider le:bg-luban-content le:text-luban-primary le:shadow-luban-popup le:outline-none le:select-none",
          padded && "le:p-2",
          className
        )}
        {...props}
      />
    </ContextMenuPortal>
  );
}

export interface LubanContextMenuItemProps
  extends React.ComponentProps<typeof ContextMenuPrimitive.Item> {
  icon?: React.ReactNode;
  shortcut?: string;
}

/** LUBAN 通用右键菜单项（32px 高、8px 圆角） */
export function LubanContextMenuItem({
  className,
  icon,
  shortcut,
  children,
  ...props
}: LubanContextMenuItemProps) {
  return (
    <ContextMenuPrimitive.Item
      data-slot="luban-context-menu-item"
      className={cn(
        "le:relative le:flex le:h-[var(--luban-size-32)] le:cursor-pointer le:items-center le:gap-2 le:rounded-luban-8 le:px-2 le:text-[12px] le:leading-4 le:text-luban-primary le:outline-none le:select-none le:transition-colors le:duration-100 le:focus:bg-luban-hover le:data-[highlighted]:bg-luban-hover le:data-[disabled]:pointer-events-none le:data-[disabled]:text-luban-hint",
        className
      )}
      {...props}
    >
      {icon !== undefined && (
        <span className="le:flex le:size-4 le:shrink-0 le:items-center le:justify-center le:[&_svg]:size-4">
          {icon}
        </span>
      )}
      <span className="le:min-w-0 le:flex-1 le:truncate">{children}</span>
      {shortcut && (
        <span className="le:ml-4 le:shrink-0 le:text-[10px] le:leading-4 le:text-luban-hint">
          {shortcut}
        </span>
      )}
    </ContextMenuPrimitive.Item>
  );
}

/** LUBAN 通用右键菜单勾选条目 */
export function LubanContextMenuCheckboxItem({
  className,
  children,
  checked,
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.CheckboxItem>) {
  return (
    <ContextMenuPrimitive.CheckboxItem
      data-slot="luban-context-menu-checkbox-item"
      checked={checked}
      className={cn(
        "le:relative le:flex le:h-[var(--luban-size-32)] le:cursor-pointer le:items-center le:gap-2 le:rounded-luban-8 le:pr-2 le:pl-7 le:text-[12px] le:leading-4 le:text-luban-primary le:outline-none le:select-none le:transition-colors le:duration-100 le:focus:bg-luban-hover le:data-[highlighted]:bg-luban-hover le:data-[disabled]:pointer-events-none le:data-[disabled]:text-luban-hint",
        className
      )}
      {...props}
    >
      <span className="le:pointer-events-none le:absolute le:left-2 le:flex le:size-4 le:items-center le:justify-center le:text-luban-accent">
        <ContextMenuPrimitive.ItemIndicator>
          <LubanIcon name="checkmark" size={14} />
        </ContextMenuPrimitive.ItemIndicator>
      </span>
      <span className="le:min-w-0 le:flex-1 le:truncate">{children}</span>
    </ContextMenuPrimitive.CheckboxItem>
  );
}

/** LUBAN 通用右键菜单单选条目 */
export function LubanContextMenuRadioItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.RadioItem>) {
  return (
    <ContextMenuPrimitive.RadioItem
      data-slot="luban-context-menu-radio-item"
      className={cn(
        "le:relative le:flex le:h-[var(--luban-size-32)] le:cursor-pointer le:items-center le:gap-2 le:rounded-luban-8 le:pr-2 le:pl-7 le:text-[12px] le:leading-4 le:text-luban-primary le:outline-none le:select-none le:transition-colors le:duration-100 le:focus:bg-luban-hover le:data-[highlighted]:bg-luban-hover le:data-[disabled]:pointer-events-none le:data-[disabled]:text-luban-hint",
        className
      )}
      {...props}
    >
      <span className="le:pointer-events-none le:absolute le:left-2.5 le:flex le:size-3.5 le:items-center le:justify-center">
        <ContextMenuPrimitive.ItemIndicator>
          <span className="le:block le:size-1.5 le:rounded-full le:bg-luban-accent" />
        </ContextMenuPrimitive.ItemIndicator>
      </span>
      <span className="le:min-w-0 le:flex-1 le:truncate">{children}</span>
    </ContextMenuPrimitive.RadioItem>
  );
}

export interface LubanContextMenuSubTriggerProps
  extends React.ComponentProps<typeof ContextMenuPrimitive.SubTrigger> {
  icon?: React.ReactNode;
}

/** LUBAN 通用右键菜单子菜单触发项 */
export function LubanContextMenuSubTrigger({
  className,
  icon,
  children,
  ...props
}: LubanContextMenuSubTriggerProps) {
  return (
    <ContextMenuPrimitive.SubTrigger
      data-slot="luban-context-menu-sub-trigger"
      className={cn(
        "le:relative le:flex le:h-[var(--luban-size-32)] le:cursor-pointer le:items-center le:gap-2 le:rounded-luban-8 le:px-2 le:text-[12px] le:leading-4 le:text-luban-primary le:outline-none le:select-none le:transition-colors le:duration-100 le:focus:bg-luban-hover le:data-[highlighted]:bg-luban-hover le:data-[state=open]:bg-luban-hover le:data-[disabled]:pointer-events-none le:data-[disabled]:text-luban-hint",
        className
      )}
      {...props}
    >
      {icon !== undefined && (
        <span className="le:flex le:size-4 le:shrink-0 le:items-center le:justify-center le:[&_svg]:size-4">
          {icon}
        </span>
      )}
      <span className="le:min-w-0 le:flex-1 le:truncate">{children}</span>
      <LubanIcon name="breadcrumb-chevron" size={12} className="le:ml-3 le:shrink-0" />
    </ContextMenuPrimitive.SubTrigger>
  );
}

export interface LubanContextMenuSubContentProps
  extends React.ComponentProps<typeof ContextMenuPrimitive.SubContent> {
  /** 紧凑子菜单样式（对应 Figma E06：最小宽 128px、4px 内边距），默认 false */
  compact?: boolean;
  portalContainer?: HTMLElement | null;
}

/** LUBAN 通用右键菜单子菜单浮层（默认 sideOffset=9，紧贴一级菜单 8px 内边距 + 1px 边框的外边缘） */
export function LubanContextMenuSubContent({
  className,
  compact = false,
  sideOffset = 9,
  alignOffset = -4,
  collisionPadding = 8,
  collisionBoundary,
  portalContainer,
  ...props
}: LubanContextMenuSubContentProps) {
  const { container: defaultContainer, theme } = useLubanPortalContext();
  const container = portalContainer !== undefined ? portalContainer : defaultContainer;

  return (
    <ContextMenuPortal container={container ?? undefined}>
      <ContextMenuPrimitive.SubContent
        data-slot="luban-context-menu-sub-content"
        data-theme={theme}
        sideOffset={sideOffset}
        alignOffset={alignOffset}
        collisionPadding={collisionPadding}
        collisionBoundary={collisionBoundary ?? container ?? undefined}
        className={cn(
          "le-root le:pointer-events-auto le:z-50 le:overflow-hidden le:rounded-luban-8 le:border le:border-solid le:border-luban-divider le:bg-luban-content le:text-luban-primary le:shadow-luban-popup le:outline-none le:select-none",
          compact ? "le:min-w-[128px] le:p-1" : "le:min-w-[168px] le:p-2",
          className
        )}
        {...props}
      />
    </ContextMenuPortal>
  );
}

/** LUBAN 通用右键菜单分隔线 */
export function LubanContextMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.Separator>) {
  return (
    <ContextMenuPrimitive.Separator
      data-slot="luban-context-menu-separator"
      className={cn("le:mx-2 le:my-1 le:h-px le:bg-luban-divider", className)}
      {...props}
    />
  );
}
