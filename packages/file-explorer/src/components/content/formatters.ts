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
