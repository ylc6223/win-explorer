import type { CSSProperties } from "react";
import folderTitleSvg from "./files/folder-title.svg";
import breadcrumbChevronSvg from "./ui/breadcrumb-chevron.svg";
import caretDownSvg from "./ui/caret-down.svg";
import checkmarkSvg from "./ui/checkmark.svg";
import chevronDownSvg from "./ui/chevron-down.svg";
import chevronUpSvg from "./ui/chevron-up.svg";
import copySvg from "./ui/copy.svg";
import cutSvg from "./ui/cut.svg";
import deleteSvg from "./ui/delete.svg";
import driveSvg from "./ui/drive.svg";
import dropdownChevronSvg from "./ui/dropdown-chevron.svg";
import fileNewSvg from "./ui/file-new.svg";
import folderNewSvg from "./ui/folder-new.svg";
import linkSvg from "./ui/link.svg";
import menuActionsSvg from "./ui/menu-actions.svg";
import menuLayoutSvg from "./ui/menu-layout.svg";
import menuSortSvg from "./ui/menu-sort.svg";
import navBackSvg from "./ui/nav-back.svg";
import navForwardSvg from "./ui/nav-forward.svg";
import navRefreshSvg from "./ui/nav-refresh.svg";
import navUpSvg from "./ui/nav-up.svg";
import openSvg from "./ui/open.svg";
import pasteSvg from "./ui/paste.svg";
import renameSvg from "./ui/rename.svg";
import searchSvg from "./ui/search.svg";
import selectAllSvg from "./ui/select-all.svg";
import sidebarToggleSvg from "./ui/sidebar-toggle.svg";
import spinnerSvg from "./ui/spinner.svg";
import statusErrorSvg from "./ui/status-error.svg";
import statusInfoSvg from "./ui/status-info.svg";
import statusSuccessSvg from "./ui/status-success.svg";
import statusWarningSvg from "./ui/status-warning.svg";
import tagAllSvg from "./ui/tag-all.svg";
import toolsSvg from "./ui/tools.svg";
import uploadSvg from "./ui/upload.svg";
import webappSvg from "./ui/webapp.svg";
import winCloseSvg from "./ui/win-close.svg";
import winMaximizeSvg from "./ui/win-maximize.svg";
import winMinimizeSvg from "./ui/win-minimize.svg";

const LUBAN_ICON_URLS = {
  "win-minimize": winMinimizeSvg,
  "win-maximize": winMaximizeSvg,
  "win-close": winCloseSvg,
  "folder-title": folderTitleSvg,
  drive: driveSvg,
  "chevron-down": chevronDownSvg,
  "chevron-up": chevronUpSvg,
  "tag-all": tagAllSvg,
  "nav-back": navBackSvg,
  "nav-forward": navForwardSvg,
  "nav-up": navUpSvg,
  "nav-refresh": navRefreshSvg,
  "breadcrumb-chevron": breadcrumbChevronSvg,
  search: searchSvg,
  "caret-down": caretDownSvg,
  "sidebar-toggle": sidebarToggleSvg,
  "folder-new": folderNewSvg,
  "file-new": fileNewSvg,
  webapp: webappSvg,
  cut: cutSvg,
  copy: copySvg,
  paste: pasteSvg,
  rename: renameSvg,
  delete: deleteSvg,
  upload: uploadSvg,
  tools: toolsSvg,
  "menu-actions": menuActionsSvg,
  "menu-sort": menuSortSvg,
  "menu-layout": menuLayoutSvg,
  "dropdown-chevron": dropdownChevronSvg,
  open: openSvg,
  checkmark: checkmarkSvg,
  spinner: spinnerSvg,
  "select-all": selectAllSvg,
  link: linkSvg,
  "status-info": statusInfoSvg,
  "status-success": statusSuccessSvg,
  "status-warning": statusWarningSvg,
  "status-error": statusErrorSvg,
} as const;

export type LubanIconName = keyof typeof LUBAN_ICON_URLS;

export interface LubanIconProps {
  /** 图标名称（全部来自 Figma 产品稿导出或独立中性辅助 SVG） */
  name: LubanIconName;
  /** 图标尺寸（px），默认 16 */
  size?: number;
  /** 附加类名 */
  className?: string;
  /** 附加行内样式 */
  style?: CSSProperties;
}

/**
 * LUBAN 专属界面操作图标组件（离线 SVG，与 Win11 及 Fluent 图标完全隔离）。
 */
export function LubanIcon({ name, size = 16, className, style }: LubanIconProps) {
  return (
    <img
      src={LUBAN_ICON_URLS[name]}
      data-luban-icon={name}
      alt=""
      aria-hidden="true"
      draggable={false}
      width={size}
      height={size}
      className={className}
      style={{ width: size, height: size, flexShrink: 0, display: "block", ...style }}
    />
  );
}
