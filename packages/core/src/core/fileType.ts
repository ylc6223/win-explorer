import { splitExtension } from "./naming.js";
import type { FileItem } from "./types.js";

const EXTENSION_TYPE_LABELS: ReadonlyMap<string, string> = new Map([
  ["txt", "文本文档"],
  ["md", "Markdown 文件"],
  ["pdf", "PDF 文档"],
  ["doc", "Word 文档"],
  ["docx", "Word 文档"],
  ["xls", "Excel 工作表"],
  ["xlsx", "Excel 工作表"],
  ["csv", "CSV 文件"],
  ["ppt", "PowerPoint 演示文稿"],
  ["pptx", "PowerPoint 演示文稿"],
  ["png", "PNG 图像"],
  ["jpg", "JPEG 图像"],
  ["jpeg", "JPEG 图像"],
  ["gif", "GIF 图像"],
  ["webp", "WEBP 图像"],
  ["svg", "SVG 图像"],
  ["mp3", "MP3 音频"],
  ["wav", "WAV 音频"],
  ["flac", "FLAC 音频"],
  ["mp4", "MP4 视频"],
  ["mkv", "MKV 视频"],
  ["mov", "MOV 视频"],
  ["zip", "ZIP 压缩文件夹"],
  ["rar", "RAR 压缩文件"],
  ["7z", "7Z 压缩文件"],
  ["tar", "TAR 归档文件"],
  ["gz", "GZ 压缩文件"],
  ["json", "JSON 文件"],
  ["js", "JavaScript 文件"],
  ["ts", "TypeScript 文件"],
  ["tsx", "TypeScript React 文件"],
  ["jsx", "JavaScript React 文件"],
  ["html", "HTML 文档"],
  ["css", "CSS 样式表"],
  ["xml", "XML 文档"],
  ["exe", "应用程序"],
  ["msi", "Windows Installer 程序包"],
]);

/** 资源管理器显示和排序时使用同一个类型名称。 */
export function formatItemType(item: FileItem): string {
  if (item.kind === "directory") return "文件夹";
  const extension = splitExtension(item.name).ext.slice(1).toLowerCase();
  if (!extension) return "文件";
  return EXTENSION_TYPE_LABELS.get(extension) ?? `${extension.toUpperCase()} 文件`;
}
