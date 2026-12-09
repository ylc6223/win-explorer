import { type FileItem, formatDate, formatFileSize } from "@win-explorer/core";

const DETAILS_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
};

/** 格式化“修改日期”列（中文 24 小时制；缺失时留空） */
export function formatItemModifiedAt(item: FileItem): string {
  if (item.modifiedAt === undefined) return "";
  return formatDate(item.modifiedAt, {
    locale: "zh-CN",
    format: DETAILS_DATE_FORMAT,
    fallback: "",
  });
}

const SELECTION_SIZE_UNITS = ["B", "KB", "MB", "GB", "TB", "PB"] as const;

/** 格式化“大小”列（文件夹留空，文件自动换算 B/KB/MB/GB） */
export function formatItemSize(item: FileItem): string {
  if (item.kind === "directory") return "";
  return formatFileSize(item.size, { decimals: 1, fallback: "" });
}

/**
 * 格式化状态栏选中文件总大小，遵循 Windows 11 3 位有效数字习惯：
 * < 1024 B 显示整数 B；>= 1 KB 时，< 10 保留 2 位小数（如 1.04 MB），
 * < 100 保留 1 位小数（如 48.0 KB、32.3 MB），>= 100 显示整数（如 512 KB）。
 */
export function formatSelectionSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < SELECTION_SIZE_UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  const decimals = value < 10 ? 2 : value < 100 ? 1 : 0;
  return `${value.toFixed(decimals)} ${SELECTION_SIZE_UNITS[unit]}`;
}
