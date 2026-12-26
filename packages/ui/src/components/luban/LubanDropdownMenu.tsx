import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuSub,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { CheckmarkRegular, ChevronRightRegular } from "@fluentui/react-icons";
import { DropdownMenu as DropdownMenuPrimitive } from "radix-ui";
import type * as React from "react";
import { useLubanPortalContext } from "./LubanPortalContext";

export function LubanDropdownMenu({
  modal = false,
  ...props
}: React.ComponentProps<typeof DropdownMenu>) {
  return <DropdownMenu modal={modal} {...props} />;
}

export const LubanDropdownMenuTrigger = DropdownMenuTrigger;
export const LubanDropdownMenuGroup = DropdownMenuGroup;
export const LubanDropdownMenuSub = DropdownMenuSub;
export const LubanDropdownMenuRadioGroup = DropdownMenuRadioGroup;

export interface LubanDropdownMenuContentProps
  extends React.ComponentProps<typeof DropdownMenuPrimitive.Content> {
  /** 显式覆盖 Portal 挂载容器；省略时自动读取 `LubanPortalProvider` */
  portalContainer?: HTMLElement | null;
}

/**
 * LUBAN 风格下拉菜单浮层（白底、8px 圆角、#dddddd 描边、双层投影，挂载到 `.le-root` 内）
 */
export function LubanDropdownMenuContent({
  className,
  sideOffset = 4,
  align = "start",
  collisionPadding = 8,
  collisionBoundary,
  portalContainer,
  ...props
}: LubanDropdownMenuContentProps) {
  const { container: defaultContainer, theme } = useLubanPortalContext();
  const container = portalContainer !== undefined ? portalContainer : defaultContainer;

  return (
    <DropdownMenuPortal container={container ?? undefined}>
      <DropdownMenuPrimitive.Content
        data-slot="luban-dropdown-menu-content"
        data-theme={theme}
        sideOffset={sideOffset}
        align={align}
        collisionPadding={collisionPadding}
        collisionBoundary={collisionBoundary ?? container ?? undefined}
        className={cn(
          "le-root le:pointer-events-auto le:z-50 le:min-w-[168px] le:overflow-x-hidden le:overflow-y-auto le:rounded-luban-8 le:border le:border-solid le:border-luban-divider le:bg-luban-content le:p-2 le:text-luban-primary le:shadow-luban-popup le:outline-none le:select-none",
          className
        )}
        {...props}
      />
    </DropdownMenuPortal>
  );
}

export interface LubanDropdownMenuItemProps
  extends React.ComponentProps<typeof DropdownMenuPrimitive.Item> {
  /** 左侧 16px 图标插槽 */
  icon?: React.ReactNode;
  /** 右侧快捷键提示文本 */
  shortcut?: string;
}

/** LUBAN 下拉菜单项（32px 高、8px 圆角） */
export function LubanDropdownMenuItem({
  className,
  icon,
  shortcut,
  children,
  ...props
}: LubanDropdownMenuItemProps) {
  return (
    <DropdownMenuPrimitive.Item
      data-slot="luban-dropdown-menu-item"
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
    </DropdownMenuPrimitive.Item>
  );
}

export interface LubanDropdownMenuCheckboxItemProps
  extends React.ComponentProps<typeof DropdownMenuPrimitive.CheckboxItem> {}

/** LUBAN 勾选菜单项（用于开关选项） */
export function LubanDropdownMenuCheckboxItem({
  className,
  children,
  checked,
  ...props
}: LubanDropdownMenuCheckboxItemProps) {
  return (
    <DropdownMenuPrimitive.CheckboxItem
      data-slot="luban-dropdown-menu-checkbox-item"
      checked={checked}
      className={cn(
        "le:relative le:flex le:h-[var(--luban-size-32)] le:cursor-pointer le:items-center le:gap-2 le:rounded-luban-8 le:pr-2 le:pl-7 le:text-[12px] le:leading-4 le:text-luban-primary le:outline-none le:select-none le:transition-colors le:duration-100 le:focus:bg-luban-hover le:data-[highlighted]:bg-luban-hover le:data-[disabled]:pointer-events-none le:data-[disabled]:text-luban-hint",
        className
      )}
      {...props}
    >
      <span className="le:pointer-events-none le:absolute le:left-2 le:flex le:size-4 le:items-center le:justify-center le:text-luban-accent">
        <DropdownMenuPrimitive.ItemIndicator>
          <CheckmarkRegular className="le:size-3.5" />
        </DropdownMenuPrimitive.ItemIndicator>
      </span>
      <span className="le:min-w-0 le:flex-1 le:truncate">{children}</span>
    </DropdownMenuPrimitive.CheckboxItem>
  );
}

export interface LubanDropdownMenuRadioItemProps
  extends React.ComponentProps<typeof DropdownMenuPrimitive.RadioItem> {
  /** 左侧图标（可选） */
  icon?: React.ReactNode;
}

/** LUBAN 单选菜单项（用于排序和布局切换） */
export function LubanDropdownMenuRadioItem({
  className,
  icon,
  children,
  ...props
}: LubanDropdownMenuRadioItemProps) {
  return (
    <DropdownMenuPrimitive.RadioItem
      data-slot="luban-dropdown-menu-radio-item"
      className={cn(
        "le:relative le:flex le:h-[var(--luban-size-32)] le:cursor-pointer le:items-center le:gap-2 le:rounded-luban-8 le:pr-2 le:pl-7 le:text-[12px] le:leading-4 le:text-luban-primary le:outline-none le:select-none le:transition-colors le:duration-100 le:focus:bg-luban-hover le:data-[highlighted]:bg-luban-hover le:data-[disabled]:pointer-events-none le:data-[disabled]:text-luban-hint",
        className
      )}
      {...props}
    >
      <span className="le:pointer-events-none le:absolute le:left-2.5 le:flex le:size-3.5 le:items-center le:justify-center">
        <DropdownMenuPrimitive.ItemIndicator>
          <span className="le:block le:size-1.5 le:rounded-full le:bg-luban-accent" />
        </DropdownMenuPrimitive.ItemIndicator>
      </span>
      {icon !== undefined && (
        <span className="le:flex le:size-4 le:shrink-0 le:items-center le:justify-center le:[&_svg]:size-4">
          {icon}
        </span>
      )}
      <span className="le:min-w-0 le:flex-1 le:truncate">{children}</span>
    </DropdownMenuPrimitive.RadioItem>
  );
}

/** LUBAN 下拉菜单分组标题 */
export function LubanDropdownMenuLabel({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Label>) {
  return (
    <DropdownMenuPrimitive.Label
      data-slot="luban-dropdown-menu-label"
      className={cn(
        "le:px-2 le:py-1.5 le:text-[10px] le:leading-4 le:font-medium le:text-luban-secondary",
        className
      )}
      {...props}
    />
  );
}

export interface LubanDropdownMenuSubTriggerProps
  extends React.ComponentProps<typeof DropdownMenuPrimitive.SubTrigger> {
  icon?: React.ReactNode;
}

/** LUBAN 二级子菜单触发项 */
export function LubanDropdownMenuSubTrigger({
  className,
  icon,
  children,
  ...props
}: LubanDropdownMenuSubTriggerProps) {
  return (
    <DropdownMenuPrimitive.SubTrigger
      data-slot="luban-dropdown-menu-sub-trigger"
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
      <ChevronRightRegular className="le:ml-3 le:size-3.5 le:shrink-0 le:text-luban-secondary" />
    </DropdownMenuPrimitive.SubTrigger>
  );
}

export interface LubanDropdownMenuSubContentProps
  extends React.ComponentProps<typeof DropdownMenuPrimitive.SubContent> {
  portalContainer?: HTMLElement | null;
}

/** LUBAN 二级子菜单浮层 */
export function LubanDropdownMenuSubContent({
  className,
  sideOffset = 2,
  collisionPadding = 8,
  collisionBoundary,
  portalContainer,
  ...props
}: LubanDropdownMenuSubContentProps) {
  const { container: defaultContainer, theme } = useLubanPortalContext();
  const container = portalContainer !== undefined ? portalContainer : defaultContainer;

  return (
    <DropdownMenuPortal container={container ?? undefined}>
      <DropdownMenuPrimitive.SubContent
        data-slot="luban-dropdown-menu-sub-content"
        data-theme={theme}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        collisionBoundary={collisionBoundary ?? container ?? undefined}
        className={cn(
          "le-root le:pointer-events-auto le:z-50 le:min-w-[160px] le:overflow-x-hidden le:overflow-y-auto le:rounded-luban-8 le:border le:border-solid le:border-luban-divider le:bg-luban-content le:p-2 le:text-luban-primary le:shadow-luban-popup le:outline-none le:select-none",
          className
        )}
        {...props}
      />
    </DropdownMenuPortal>
  );
}

/** LUBAN 下拉菜单分隔线 */
export function LubanDropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Separator>) {
  return (
    <DropdownMenuPrimitive.Separator
      data-slot="luban-dropdown-menu-separator"
      className={cn("le:mx-2 le:my-1 le:h-px le:bg-luban-divider", className)}
      {...props}
    />
  );
}
