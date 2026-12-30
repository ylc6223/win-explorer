import type { FileItem } from "@win-explorer/core";

/** 权限详情条目（P2 属性“权限”页签使用） */
export interface LubanAclEntry {
  id: string;
  principal: string;
  role: "owner" | "editor" | "viewer" | "custom";
  canRead: boolean;
  canWrite: boolean;
  canDelete: boolean;
}

/** 预览面板补充的键值信息项 */
export interface LubanPreviewDetailItem {
  label: string;
  value: string;
}

/** LUBAN 版在 FileItem.meta 中读取的推荐扩展字段（全部可选） */
export interface LubanFileMeta {
  /** 是否为隐藏文件/文件夹；开启“显示隐藏文件”开关后才展示 */
  hidden?: boolean;
  /** 绑定在条目上的标签 ID 列表 */
  tagIds?: string[];
  /** 媒体或模型分辨率文本，例如 "512 × 2880" */
  resolution?: string;
  /** 目录内直接包含的子文件与子文件夹数量（用于属性常规面板） */
  childCounts?: { files: number; folders: number };
  /** 仅读属性标记（若未提供，可结合 FileItem.permissions.canWrite 推断） */
  readOnly?: boolean;
  /** 权限详情条目（P2 属性“权限”页签使用） */
  aclEntries?: LubanAclEntry[];
  /** 预览面板补充的键值信息，按顺序展示 */
  previewDetails?: LubanPreviewDetailItem[];
}

/**
 * 统一读取 `FileItem.meta` 中的 LUBAN 扩展元数据，避免在业务代码里分散使用 `as` 强转。
 */
export function getLubanMeta(
  item: Pick<FileItem, "meta"> | null | undefined
): LubanFileMeta | undefined {
  const meta = item?.meta;
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) {
    return undefined;
  }
  return meta as LubanFileMeta;
}
