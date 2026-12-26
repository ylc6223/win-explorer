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

/** 格式化“大小”列（文件夹留空，文件自动换算 B/KB/MB/GB） */
export function formatItemSize(item: FileItem): string {
  if (item.kind === "directory") return "";
  return formatFileSize(item.size, { decimals: 1, fallback: "" });
}

/** 格式化状态栏选中文件总大小，按 Windows 11 习惯保留 3 位有效数字（如 1.04 MB、48.0 KB、512 KB） */
export function formatSelectionSize(bytes: number): string {
  return formatFileSize(bytes, { decimals: "auto", fallback: "" });
}
