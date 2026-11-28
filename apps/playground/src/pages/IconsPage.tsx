import { FileIcon, type IconEntry } from "@win-explorer/ui";
import type { DemoPageProps } from "../routes";

interface PreviewFileItem {
  label: string;
  entry: IconEntry;
  open?: boolean;
}

const FILE_ICON_SAMPLES: PreviewFileItem[] = [
  { label: "文件夹（闭合）", entry: { kind: "directory", name: "项目资料" } },
  { label: "文件夹（展开）", entry: { kind: "directory", name: "项目资料" }, open: true },
  { label: "根目录 / 磁盘", entry: { kind: "directory", path: "/" } },
  { label: "桌面", entry: { kind: "directory", name: "Desktop" } },
  { label: "文档", entry: { kind: "directory", name: "文档" } },
  { label: "下载", entry: { kind: "directory", name: "下载" } },
  { label: "图片", entry: { kind: "directory", name: "图片" } },
  { label: "音乐", entry: { kind: "directory", name: "音乐" } },
  { label: "视频", entry: { kind: "directory", name: "视频" } },
  { label: "PDF", entry: { kind: "file", name: "规划.pdf" } },
  { label: "Word", entry: { kind: "file", name: "合同.docx" } },
  { label: "Excel", entry: { kind: "file", name: "预算.xlsx" } },
  { label: "PowerPoint", entry: { kind: "file", name: "汇报.pptx" } },
  { label: "Markdown", entry: { kind: "file", name: "README.md" } },
  { label: "压缩包", entry: { kind: "file", name: "归档.zip" } },
  { label: "音频", entry: { kind: "file", name: "bgm.mp3" } },
  { label: "字体", entry: { kind: "file", name: "Segoe.woff2" } },
  { label: "可执行程序", entry: { kind: "file", name: "setup.exe" } },
  { label: "图片", entry: { kind: "file", name: "photo.png" } },
  { label: "视频", entry: { kind: "file", name: "movie.mp4" } },
  { label: "代码", entry: { kind: "file", name: "App.tsx" } },
  { label: "配置", entry: { kind: "file", name: "package.json" } },
  { label: "网页", entry: { kind: "file", name: "index.html" } },
  { label: "数据库", entry: { kind: "file", name: "data.sqlite" } },
  { label: "纯文本", entry: { kind: "file", name: "notes.txt" } },
  { label: "通用文件", entry: { kind: "file", name: "unknown" } },
];

export function IconsPage({ theme, material }: DemoPageProps) {
  return (
    <div
      data-theme={theme}
      data-material={material}
      className="we-root we-scroll"
      style={{
        height: "100%",
        overflow: "auto",
        padding: "24px",
        display: "grid",
        gap: "16px",
        alignContent: "start",
      }}
    >
      <h2 style={{ margin: 0, fontSize: "16px", fontWeight: 600 }}>
        文件与目录彩色矢量图标（全部本地离线 .svg｜大图标 48px + 列表 20px）
      </h2>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(136px, 1fr))",
          gap: "12px",
          alignContent: "start",
        }}
      >
        {FILE_ICON_SAMPLES.map((item) => (
          <div
            key={item.label}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "8px",
              padding: "12px",
              borderRadius: "var(--we-radius-overlay)",
              border: "1px solid var(--we-border-card)",
              backgroundColor: "var(--we-bg-elevated)",
              textAlign: "center",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-end", gap: "10px" }}>
              <FileIcon entry={item.entry} open={item.open} size={48} />
              <FileIcon entry={item.entry} open={item.open} size={20} />
            </div>
            <div style={{ fontSize: "12px", fontWeight: 500 }}>{item.label}</div>
            <div style={{ fontSize: "10px", color: "var(--we-text-secondary)" }}>
              {item.entry.name ?? item.entry.path}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
