import type { CSSProperties, ReactNode } from "react";
import { type FileIconCategory, type IconEntry, resolveFileIconCategory } from "./category";
import audioSvg from "./svg/audio.svg";
import codeSvg from "./svg/code.svg";
import desktopFolderSvg from "./svg/desktopfolder.svg";
import documentsFolderSvg from "./svg/documentsfolder.svg";
import docxSvg from "./svg/docx.svg";
import driveSvg from "./svg/drive.svg";
import exeSvg from "./svg/exe.svg";
import folderDownloadsSvg from "./svg/folder-downloads.svg";
import folderMusicSvg from "./svg/folder-music.svg";
import folderOpenSvg from "./svg/folder-open.svg";
import folderVideosSvg from "./svg/folder-videos.svg";
import folderSvg from "./svg/folder.svg";
import fontSvg from "./svg/font.svg";
import genericFileSvg from "./svg/genericfile.svg";
import htmlSvg from "./svg/html.svg";
import markdownSvg from "./svg/markdown.svg";
import pdfSvg from "./svg/pdf.svg";
import photoSvg from "./svg/photo.svg";
import picturesFolderSvg from "./svg/picturesfolder.svg";
import pptxSvg from "./svg/pptx.svg";
import txtSvg from "./svg/txt.svg";
import videoSvg from "./svg/video.svg";
import xlsxSvg from "./svg/xlsx.svg";
import xmlSvg from "./svg/xml.svg";
import zipSvg from "./svg/zip.svg";

const ICON_SVG_URLS: Record<FileIconCategory, string> = {
  folder: folderSvg,
  "folder-desktop": desktopFolderSvg,
  "folder-documents": documentsFolderSvg,
  "folder-downloads": folderDownloadsSvg,
  "folder-pictures": picturesFolderSvg,
  "folder-music": folderMusicSvg,
  "folder-videos": folderVideosSvg,
  drive: driveSvg,
  pdf: pdfSvg,
  word: docxSvg,
  excel: xlsxSvg,
  powerpoint: pptxSvg,
  markdown: markdownSvg,
  text: txtSvg,
  code: codeSvg,
  config: xmlSvg,
  web: htmlSvg,
  database: codeSvg,
  image: photoSvg,
  video: videoSvg,
  audio: audioSvg,
  archive: zipSvg,
  font: fontSvg,
  executable: exeSvg,
  file: genericFileSvg,
};

export interface IconResolveOptions {
  /** 图标尺寸（像素），默认 24 */
  size?: number;
  /** 目录是否处于展开态 */
  open?: boolean;
  /** 附加类名 */
  className?: string;
  /** 附加行内样式 */
  style?: CSSProperties;
}

/**
 * 可选自定义图标解析器；返回 null/undefined 时自动回退到内置本地 SVG
 */
export type IconResolver = (entry: IconEntry, options: IconResolveOptions) => ReactNode;

export interface FileIconProps extends IconResolveOptions {
  /** 文件或目录条目 */
  entry: IconEntry;
  /** 可选自定义解析器 */
  resolver?: IconResolver;
}

/**
 * 获取条目对应的本地纯矢量 SVG URL
 */
export function resolveFileIconUrl(entry: IconEntry, open = false): string {
  const category = resolveFileIconCategory(entry);
  return category === "folder" && open ? folderOpenSvg : ICON_SVG_URLS[category];
}

/**
 * 统一文件/目录彩色矢量图标组件（全部使用本地离线纯矢量 .svg）
 */
export function FileIcon({
  entry,
  size = 24,
  open = false,
  className,
  style,
  resolver,
}: FileIconProps) {
  if (resolver) {
    const custom = resolver(entry, { size, open, className, style });
    if (custom !== null && custom !== undefined) {
      return <>{custom}</>;
    }
  }

  return (
    <img
      src={resolveFileIconUrl(entry, open)}
      alt=""
      aria-hidden="true"
      draggable={false}
      width={size}
      height={size}
      className={className}
      style={{ width: size, height: size, flexShrink: 0, display: "block", ...style }}
    />
  );
}
