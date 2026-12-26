import { type FileItem, formatDate, formatFileSize } from "@win-explorer/core";

const LUBAN_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
};

/** 格式化时间戳为斜杠 24 小时制（如 2026/12/18 09:24，供预览面板使用） */
export function formatTimestamp(ts?: number): string {
  if (ts === undefined) return "";
  return formatDate(ts, {
    locale: "zh-CN",
    format: LUBAN_DATE_FORMAT,
    fallback: "",
  });
}

/** 格式化时间戳为中文年月日（如 2026年12月18日 14:09，对齐详细信息视图 B05） */
export function formatDetailsTimestamp(ts?: number): string {
  if (ts === undefined || !Number.isFinite(ts)) return "";
  const d = new Date(ts);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hour = String(d.getHours()).padStart(2, "0");
  const minute = String(d.getMinutes()).padStart(2, "0");
  return `${year}年${month}月${day}日 ${hour}:${minute}`;
}

/** 格式化“修改日期”（预览面板） */
export function formatItemModifiedAt(item: FileItem): string {
  return formatTimestamp(item.modifiedAt);
}

/** 格式化“修改日期”（详细信息视图） */
export function formatDetailsModifiedAt(item: FileItem): string {
  return formatDetailsTimestamp(item.modifiedAt);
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

/** 格式化预览面板“大小”（文件附加精确字节数，如 2.3 MB（2,368,123 字节）） */
export function formatPreviewItemSize(item: FileItem): string {
  const shortText = formatItemSize(item);
  if (!shortText) return "";
  if (item.kind === "file" && item.size !== undefined && Number.isFinite(item.size)) {
    return `${shortText}（${item.size.toLocaleString("en-US")} 字节）`;
  }
  return shortText;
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
