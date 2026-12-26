import type { CSSProperties } from "react";
import fileGenericSvg from "./files/file-generic.svg";
import folderSvg from "./files/folder.svg";

export interface LubanFileIconEntry {
  kind: "file" | "directory";
  name?: string;
  path?: string;
  thumbnailUrl?: string;
}

export interface LubanFileIconProps {
  /** 文件或目录条目 */
  entry: LubanFileIconEntry;
  /** 图标尺寸（px），默认 48 */
  size?: number;
  /** 附加类名 */
  className?: string;
  /** 附加行内样式 */
  style?: CSSProperties;
}

/**
 * LUBAN 专属文件/文件夹图标组件：
 * - 目录使用 Figma 产品稿导出的 `folder.svg`；
 * - 文件在提供 `thumbnailUrl` 且尺寸 >= 24 时渲染缩略图，否则使用 LUBAN 风格离线 `file-generic.svg`。
 */
export function LubanFileIcon({ entry, size = 48, className, style }: LubanFileIconProps) {
  const showThumb = entry.kind === "file" && Boolean(entry.thumbnailUrl) && size >= 24;
  const src = showThumb
    ? (entry.thumbnailUrl as string)
    : entry.kind === "directory"
      ? folderSvg
      : fileGenericSvg;

  return (
    <img
      src={src}
      data-luban-file-icon={entry.kind}
      alt=""
      aria-hidden="true"
      draggable={false}
      width={size}
      height={size}
      className={className}
      style={{
        width: size,
        height: size,
        flexShrink: 0,
        display: "block",
        objectFit: showThumb ? "contain" : undefined,
        ...style,
      }}
    />
  );
}
