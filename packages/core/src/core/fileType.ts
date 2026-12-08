import { fileTypeLabels } from "./fileTypeLabels.js";
import { splitExtension } from "./naming.js";
import type { FileItem } from "./types.js";

/** 资源管理器显示和排序时使用同一个类型名称。 */
export function formatItemType(item: FileItem): string {
  if (item.kind === "directory") return "文件夹";
  const extension = splitExtension(item.name).ext.slice(1).toLowerCase();
  if (!extension) return "文件";
  return fileTypeLabels.get(extension) ?? `${extension.toUpperCase()} 文件`;
}
