/**
 * 图标解析所需的最小条目信息（与 @win-explorer/core 的 FileItem 结构兼容，保持零依赖）
 */
export interface IconEntry {
  kind: "file" | "directory";
  name?: string;
  path?: string;
  extension?: string;
  mimeType?: string;
}

const FOLDER_ALIASES = {
  "folder-desktop": ["desktop", "桌面"],
  "folder-documents": ["documents", "document", "文档"],
  "folder-downloads": ["downloads", "download", "下载"],
  "folder-pictures": ["pictures", "picture", "photos", "图片"],
  "folder-music": ["music", "音乐"],
  "folder-videos": ["videos", "video", "视频"],
} as const;

const FILE_EXTENSIONS = {
  pdf: ["pdf"],
  word: ["doc", "docx", "rtf", "odt"],
  excel: ["xls", "xlsx", "csv", "ods"],
  powerpoint: ["ppt", "pptx", "odp"],
  markdown: ["md", "mdx"],
  text: ["txt", "log"],
  code: [
    "ts",
    "tsx",
    "js",
    "jsx",
    "mjs",
    "cjs",
    "py",
    "go",
    "rs",
    "java",
    "kt",
    "c",
    "cpp",
    "h",
    "hpp",
    "cs",
    "rb",
    "php",
    "swift",
    "vue",
    "svelte",
    "css",
    "scss",
    "less",
  ],
  web: ["html", "htm", "xml", "url"],
  config: ["json", "jsonc", "yaml", "yml", "toml", "ini", "env", "conf"],
  database: ["sql", "db", "sqlite", "sqlite3"],
  image: [
    "png",
    "jpg",
    "jpeg",
    "gif",
    "webp",
    "svg",
    "bmp",
    "ico",
    "avif",
    "heic",
    "tif",
    "tiff",
    "psd",
  ],
  video: ["mp4", "mkv", "mov", "avi", "webm", "flv", "wmv", "m4v"],
  audio: ["mp3", "wav", "flac", "ogg", "m4a", "aac", "wma", "opus"],
  archive: ["zip", "rar", "7z", "tar", "gz", "tgz", "bz2", "xz", "iso"],
  font: ["ttf", "otf", "woff", "woff2"],
  executable: ["exe", "msi", "dmg", "pkg", "app", "sh", "bash", "zsh", "bat", "cmd", "ps1"],
} as const;

export type FolderIconCategory = "drive" | "folder" | keyof typeof FOLDER_ALIASES;
export type FileTypeCategory = "file" | keyof typeof FILE_EXTENSIONS;
export type FileIconCategory = FolderIconCategory | FileTypeCategory;

function buildLookup<K extends string>(groups: Record<K, readonly string[]>): Record<string, K> {
  return Object.fromEntries(
    (Object.entries(groups) as [K, readonly string[]][]).flatMap(([category, keys]) =>
      keys.map((key) => [key, category])
    )
  );
}

const FOLDER_LOOKUP = buildLookup(FOLDER_ALIASES);
const EXTENSION_LOOKUP = buildLookup(FILE_EXTENSIONS);

const MIME_RULES: readonly [RegExp, FileTypeCategory][] = [
  [/^application\/pdf$/, "pdf"],
  [/^image\//, "image"],
  [/^video\//, "video"],
  [/^audio\//, "audio"],
  [/^font\//, "font"],
  [/zip|compressed|tar/, "archive"],
  [/^text\/markdown$/, "markdown"],
  [/^text\/html$/, "web"],
  [/^application\/json$/, "config"],
  [/^text\//, "text"],
];

export function extractExtension(entry: IconEntry): string | undefined {
  if (entry.extension) {
    return entry.extension.replace(/^\./, "").toLowerCase();
  }
  const base = (entry.name ?? entry.path ?? "").split("/").pop() ?? "";
  const dotIdx = base.lastIndexOf(".");
  return dotIdx > 0 && dotIdx < base.length - 1 ? base.slice(dotIdx + 1).toLowerCase() : undefined;
}

/**
 * 将文件/目录条目归一化为语义化图标分类（纯函数，无 UI 依赖）
 */
export function resolveFileIconCategory(entry: IconEntry): FileIconCategory {
  if (entry.kind === "directory") {
    if (entry.path === "/") return "drive";
    const folderName = (entry.name ?? entry.path?.replace(/\/+$/, "").split("/").pop() ?? "")
      .trim()
      .toLowerCase();
    return FOLDER_LOOKUP[folderName] ?? "folder";
  }

  const ext = extractExtension(entry);
  if (ext && EXTENSION_LOOKUP[ext]) {
    return EXTENSION_LOOKUP[ext];
  }

  const mime = entry.mimeType?.toLowerCase();
  if (mime) {
    return MIME_RULES.find(([pattern]) => pattern.test(mime))?.[1] ?? "file";
  }

  return "file";
}
