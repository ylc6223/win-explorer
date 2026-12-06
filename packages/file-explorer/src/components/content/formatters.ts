import { type FileItem, formatDate, formatFileSize } from "@win-explorer/core";

/**
 * Windows 11 中文版详细信息视图常用扩展名到类型描述的默认映射。
 * 当 `item.meta?.typeLabel` 未显式提供时作为回退。
 */
const EXTENSION_TYPE_LABELS: Record<string, string> = {
  txt: "文本文档",
  md: "Markdown 文件",
  pdf: "PDF 文档",
  doc: "Word 文档",
  docx: "Word 文档",
  xls: "Excel 工作表",
  xlsx: "Excel 工作表",
  csv: "CSV 文件",
  ppt: "PowerPoint 演示文稿",
  pptx: "PowerPoint 演示文稿",
  png: "PNG 图像",
  jpg: "JPEG 图像",
  jpeg: "JPEG 图像",
  gif: "GIF 图像",
  webp: "WEBP 图像",
  svg: "SVG 图像",
  mp3: "MP3 音频",
  wav: "WAV 音频",
  flac: "FLAC 音频",
  mp4: "MP4 视频",
  mkv: "MKV 视频",
  mov: "MOV 视频",
  zip: "ZIP 压缩文件夹",
  rar: "RAR 压缩文件",
  "7z": "7Z 压缩文件",
  tar: "TAR 归档文件",
  gz: "GZ 压缩文件",
  json: "JSON 文件",
  js: "JavaScript 文件",
  ts: "TypeScript 文件",
  tsx: "TypeScript React 文件",
  jsx: "JavaScript React 文件",
  html: "HTML 文档",
  css: "CSS 样式表",
  xml: "XML 文档",
  exe: "应用程序",
  msi: "Windows Installer 程序包",
};

const DETAILS_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
};

function extractExtension(item: FileItem): string | undefined {
  if (item.extension) return item.extension.toLowerCase();
  const dot = item.name.lastIndexOf(".");
  if (dot <= 0 || dot === item.name.length - 1) return undefined;
  return item.name.slice(dot + 1).toLowerCase();
}

/** 获取 Windows 11 中文风格的“类型”列显示文案 */
export function formatItemType(item: FileItem): string {
  if (item.kind === "directory") return "文件夹";
  const explicit = item.meta?.typeLabel;
  if (typeof explicit === "string" && explicit.trim().length > 0) {
    return explicit;
  }
  const ext = extractExtension(item);
  if (ext) {
    return EXTENSION_TYPE_LABELS[ext] ?? `${ext.toUpperCase()} 文件`;
  }
  return "文件";
}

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
