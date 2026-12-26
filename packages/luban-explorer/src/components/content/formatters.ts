import { type FileItem, formatDate, formatFileSize } from "@win-explorer/core";

const LUBAN_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
};

/** 格式化时间戳为中文 24 小时制（缺失时返回空串） */
export function formatTimestamp(ts?: number): string {
  if (ts === undefined) return "";
  return formatDate(ts, {
    locale: "zh-CN",
    format: LUBAN_DATE_FORMAT,
    fallback: "",
  });
}

/** 格式化“修改日期” */
export function formatItemModifiedAt(item: FileItem): string {
  return formatTimestamp(item.modifiedAt);
}

/** 格式化“创建日期” */
export function formatItemCreatedAt(item: FileItem): string {
  return formatTimestamp(item.createdAt);
}

/** 格式化“大小”（目录未提供 size 时留空，提供 size 时按统一格式显示） */
export function formatItemSize(item: FileItem): string {
  if (item.kind === "directory" && item.size === undefined) return "";
  return formatFileSize(item.size, { decimals: 1, fallback: "" });
}

/** 格式化状态栏/预览面板中多选文件总大小 */
export function formatSelectionSize(bytes: number): string {
  return formatFileSize(bytes, { decimals: "auto", fallback: "" });
}

/** 判断条目是否为可预览图片（存在缩略图或 MIME 类型为 image/*） */
export function isPreviewableImage(item: FileItem): boolean {
  if (item.thumbnailUrl) return true;
  return Boolean(item.mimeType?.startsWith("image/"));
}
