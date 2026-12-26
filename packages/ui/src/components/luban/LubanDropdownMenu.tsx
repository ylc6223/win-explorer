import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuSub,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { DropdownMenu as DropdownMenuPrimitive } from "radix-ui";
import type * as React from "react";
import { LubanIcon } from "../../icons/luban";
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
          "le-root le:pointer-events-auto le:z-50 le:flex le:min-w-[124px] le:flex-col le:gap-0.5 le:overflow-x-hidden le:overflow-y-auto le:rounded-luban-8 le:border le:border-solid le:border-luban-divider le:bg-luban-content le:p-1 le:text-luban-primary le:shadow-luban-popup le:outline-none le:select-none",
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

/** LUBAN 下拉菜单项（28px 高、6px 圆角、14px 字号，对齐 Figma 04/06） */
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
        "le:relative le:flex le:h-7 le:cursor-pointer le:items-center le:gap-2 le:rounded-luban-6 le:px-3 le:text-[14px] le:leading-4 le:text-luban-primary le:outline-none le:select-none le:transition-colors le:duration-100 le:focus:bg-luban-hover le:data-[highlighted]:bg-luban-hover le:data-[disabled]:pointer-events-none le:data-[disabled]:text-luban-hint",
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
  extends React.ComponentProps<typeof DropdownMenuPrimitive.CheckboxItem> {
  /** 展示形态：默认左侧对勾（check），或右侧视觉开关（switch，对齐 Figma 操作菜单） */
  variant?: "check" | "switch";
  /** switch 形态下的左侧 16px 图标插槽 */
  icon?: React.ReactNode;
}

/** LUBAN 勾选菜单项（用于开关选项） */
export function LubanDropdownMenuCheckboxItem({
  className,
  children,
  checked,
  variant = "check",
  icon,
  ...props
}: LubanDropdownMenuCheckboxItemProps) {
  const isSwitch = variant === "switch";
  const isChecked = checked === true;

  if (isSwitch) {
    return (
      <DropdownMenuPrimitive.CheckboxItem
        data-slot="luban-dropdown-menu-checkbox-item"
        checked={checked}
        className={cn(
          "le:relative le:flex le:h-7 le:cursor-pointer le:items-center le:justify-between le:gap-2 le:rounded-luban-6 le:pr-1 le:pl-3 le:text-[14px] le:leading-4 le:text-luban-primary le:outline-none le:select-none le:transition-colors le:duration-100 le:focus:bg-luban-hover le:data-[highlighted]:bg-luban-hover le:data-[state=checked]:text-luban-accent le:data-[disabled]:pointer-events-none le:data-[disabled]:text-luban-hint",
          className
        )}
        {...props}
      >
        <span className="le:flex le:min-w-0 le:flex-1 le:items-center le:gap-2">
          {icon !== undefined && (
            <span className="le:flex le:size-4 le:shrink-0 le:items-center le:justify-center le:[&_svg]:size-4">
              {icon}
            </span>
          )}
          <span className="le:min-w-0 le:flex-1 le:truncate">{children}</span>
        </span>
        <span
          aria-hidden="true"
          className={cn(
            "le:pointer-events-none le:relative le:inline-flex le:h-4 le:w-7 le:shrink-0 le:items-center le:rounded-full le:p-0.5 le:transition-colors le:duration-150",
            isChecked ? "le:bg-luban-accent" : "le:bg-luban-divider"
          )}
        >
          <span
            className={cn(
              "le:block le:size-3 le:rounded-full le:bg-luban-content le:transition-transform le:duration-150",
              isChecked ? "le:translate-x-3" : "le:translate-x-0"
            )}
          />
        </span>
      </DropdownMenuPrimitive.CheckboxItem>
    );
  }

  return (
    <DropdownMenuPrimitive.CheckboxItem
      data-slot="luban-dropdown-menu-checkbox-item"
      checked={checked}
      className={cn(
        "le:relative le:flex le:h-7 le:cursor-pointer le:items-center le:gap-2 le:rounded-luban-6 le:pr-3 le:pl-9 le:text-[14px] le:leading-4 le:text-luban-primary le:outline-none le:select-none le:transition-colors le:duration-100 le:focus:bg-luban-hover le:data-[highlighted]:bg-luban-hover le:data-[disabled]:pointer-events-none le:data-[disabled]:text-luban-hint",
        className
      )}
      {...props}
    >
      <span className="le:pointer-events-none le:absolute le:left-3 le:flex le:size-4 le:items-center le:justify-center le:text-luban-accent">
        <DropdownMenuPrimitive.ItemIndicator>
          <LubanIcon name="checkmark" size={16} />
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
  /** 指示器样式：check（默认左侧对勾，对齐排序菜单）或 none（整行灰底蓝字，对齐布局菜单） */
  indicatorStyle?: "check" | "none";
}

/** LUBAN 单选菜单项（用于排序和布局切换） */
export function LubanDropdownMenuRadioItem({
  className,
  icon,
  indicatorStyle = "check",
  children,
  ...props
}: LubanDropdownMenuRadioItemProps) {
  const showCheck = indicatorStyle === "check";

  return (
    <DropdownMenuPrimitive.RadioItem
      data-slot="luban-dropdown-menu-radio-item"
      className={cn(
        "le:relative le:flex le:h-7 le:cursor-pointer le:items-center le:gap-2 le:rounded-luban-6 le:text-[14px] le:leading-4 le:text-luban-primary le:outline-none le:select-none le:transition-colors le:duration-100 le:focus:bg-luban-hover le:data-[highlighted]:bg-luban-hover le:data-[disabled]:pointer-events-none le:data-[disabled]:text-luban-hint",
        showCheck
          ? "le:pr-3 le:pl-9"
          : "le:px-3 le:data-[state=checked]:bg-luban-hover le:data-[state=checked]:text-luban-accent",
        className
      )}
      {...props}
    >
      {showCheck && (
        <span className="le:pointer-events-none le:absolute le:left-3 le:flex le:size-4 le:items-center le:justify-center">
          <DropdownMenuPrimitive.ItemIndicator>
            <LubanIcon name="checkmark" size={16} />
          </DropdownMenuPrimitive.ItemIndicator>
        </span>
      )}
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
        "le:relative le:flex le:h-7 le:cursor-pointer le:items-center le:gap-2 le:rounded-luban-6 le:px-3 le:text-[14px] le:leading-4 le:text-luban-primary le:outline-none le:select-none le:transition-colors le:duration-100 le:focus:bg-luban-hover le:data-[highlighted]:bg-luban-hover le:data-[state=open]:bg-luban-hover le:data-[disabled]:pointer-events-none le:data-[disabled]:text-luban-hint",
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
          "le-root le:pointer-events-auto le:z-50 le:flex le:min-w-[124px] le:flex-col le:gap-0.5 le:overflow-x-hidden le:overflow-y-auto le:rounded-luban-8 le:border le:border-solid le:border-luban-divider le:bg-luban-content le:p-1 le:text-luban-primary le:shadow-luban-popup le:outline-none le:select-none",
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
      className={cn("le:mx-0 le:my-1 le:h-px le:bg-luban-divider", className)}
      {...props}
    />
  );
}
