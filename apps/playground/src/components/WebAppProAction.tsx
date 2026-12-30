import {
  LubanButton,
  LubanDropdownMenu,
  LubanDropdownMenuContent,
  LubanDropdownMenuItem,
  LubanDropdownMenuTrigger,
  LubanIcon,
  cn,
} from "@win-explorer/ui/luban";
import { useState } from "react";

const PRIMARY_BG_ENABLED =
  "linear-gradient(107.86deg, rgb(16, 165, 238) 18.82%, rgb(15, 88, 237) 81.18%)";
const PRIMARY_BG_DISABLED =
  "linear-gradient(107.86deg, rgb(185, 188, 190) 18.82%, rgb(153, 158, 168) 81.18%)";
const PRIMARY_ICON_BG_ENABLED =
  "linear-gradient(147.65deg, rgb(58, 134, 245) 7.11%, rgb(56, 39, 207) 92.89%)";
const PRIMARY_ICON_BG_DISABLED =
  "linear-gradient(147.65deg, rgb(177, 177, 177) 7.11%, rgb(141, 141, 141) 92.89%)";

export interface WebAppProActionProps {
  /** 软件选项列表；不传时为普通点击按钮，传入时渲染纯文字等宽下拉菜单 */
  apps?: readonly string[];
  disabled?: boolean;
  onSelectApp?: (appName: string) => void;
  onClick?: () => void;
}

/**
 * 业务侧通过 `renderCommandBarActions` 插槽渲染的“WebApp Pro”按钮示例。
 * 直接组合 `@win-explorer/ui/luban` 控件，不侵入 `@win-explorer/luban-explorer` 核心包。
 */
export function WebAppProAction({ apps, disabled, onSelectApp, onClick }: WebAppProActionProps) {
  const [open, setOpen] = useState(false);

  const iconBox = (
    <span
      className="le:flex le:size-8 le:shrink-0 le:items-center le:justify-center le:rounded-l-luban-6 le:rounded-r-none"
      style={{
        backgroundImage: disabled ? PRIMARY_ICON_BG_DISABLED : PRIMARY_ICON_BG_ENABLED,
      }}
    >
      <LubanIcon name="webapp" size={20} />
    </span>
  );

  if (apps && apps.length > 0) {
    return (
      <LubanDropdownMenu open={open} onOpenChange={setOpen}>
        <LubanDropdownMenuTrigger asChild>
          <LubanButton
            variant="primary"
            size="md"
            data-slot="primary-action-button"
            disabled={disabled}
            className="le-text-action le:h-[var(--luban-size-32)] le:gap-2.5 le:overflow-hidden le:rounded-luban-6 le:border-0 le:disabled:opacity-100"
            style={{
              paddingLeft: 0,
              paddingRight: 10,
              backgroundImage: disabled ? PRIMARY_BG_DISABLED : PRIMARY_BG_ENABLED,
            }}
          >
            {iconBox}
            <span className={cn("le:flex le:items-center le:gap-1.5", disabled && "le:opacity-50")}>
              <span>WebApp Pro</span>
              <LubanIcon
                name="dropdown-chevron"
                size={14}
                className={cn(
                  "le:brightness-0 le:invert le:transition-transform le:duration-150",
                  open && "le:rotate-180"
                )}
              />
            </span>
          </LubanButton>
        </LubanDropdownMenuTrigger>
        <LubanDropdownMenuContent
          align="start"
          style={{
            width: "var(--radix-dropdown-menu-trigger-width)",
            minWidth: 0,
            maxWidth: "var(--radix-dropdown-menu-trigger-width)",
          }}
        >
          {apps.map((app) => (
            <LubanDropdownMenuItem key={app} onSelect={() => onSelectApp?.(app)}>
              {app}
            </LubanDropdownMenuItem>
          ))}
        </LubanDropdownMenuContent>
      </LubanDropdownMenu>
    );
  }

  return (
    <LubanButton
      variant="primary"
      size="md"
      data-slot="primary-action-button"
      disabled={disabled}
      onClick={onClick}
      className="le-text-action le:h-[var(--luban-size-32)] le:gap-3 le:overflow-hidden le:rounded-luban-6 le:border-0 le:disabled:opacity-100"
      style={{
        paddingLeft: 0,
        paddingRight: 12,
        backgroundImage: disabled ? PRIMARY_BG_DISABLED : PRIMARY_BG_ENABLED,
      }}
    >
      {iconBox}
      <span className={cn(disabled && "le:opacity-50")}>WebApp Pro</span>
    </LubanButton>
  );
}
