import { describe, expect, it } from "vitest";
import { resolveFileIconUrl } from "../../src/icons/FileIcon";
import { resolveFileIconCategory } from "../../src/icons/category";

describe("resolveFileIconCategory", () => {
  it("识别根目录、系统特色目录和普通文件夹", () => {
    expect(resolveFileIconCategory({ kind: "directory", path: "/" })).toBe("drive");
    expect(resolveFileIconCategory({ kind: "directory", name: "文档" })).toBe("folder-documents");
    expect(resolveFileIconCategory({ kind: "directory", name: "Documents" })).toBe(
      "folder-documents"
    );
    expect(resolveFileIconCategory({ kind: "directory", name: "图片" })).toBe("folder-pictures");
    expect(resolveFileIconCategory({ kind: "directory", name: "下载" })).toBe("folder-downloads");
    expect(resolveFileIconCategory({ kind: "directory", name: "Music" })).toBe("folder-music");
    expect(resolveFileIconCategory({ kind: "directory", name: "视频" })).toBe("folder-videos");
    expect(resolveFileIconCategory({ kind: "directory", name: "Desktop" })).toBe("folder-desktop");
    expect(resolveFileIconCategory({ kind: "directory", name: "项目资料" })).toBe("folder");
  });

  it("按扩展名（含从文件名自动提取）映射文件分类", () => {
    expect(resolveFileIconCategory({ kind: "file", name: "规划.pdf" })).toBe("pdf");
    expect(resolveFileIconCategory({ kind: "file", name: "合同.DOCX" })).toBe("word");
    expect(resolveFileIconCategory({ kind: "file", extension: "xlsx" })).toBe("excel");
    expect(resolveFileIconCategory({ kind: "file", extension: ".pptx" })).toBe("powerpoint");
    expect(resolveFileIconCategory({ kind: "file", name: "README.md" })).toBe("markdown");
    expect(resolveFileIconCategory({ kind: "file", name: "index.tsx" })).toBe("code");
    expect(resolveFileIconCategory({ kind: "file", name: "package.json" })).toBe("config");
    expect(resolveFileIconCategory({ kind: "file", name: "cover.webp" })).toBe("image");
    expect(resolveFileIconCategory({ kind: "file", name: "demo.mp4" })).toBe("video");
    expect(resolveFileIconCategory({ kind: "file", name: "bgm.mp3" })).toBe("audio");
    expect(resolveFileIconCategory({ kind: "file", name: "backup.zip" })).toBe("archive");
    expect(resolveFileIconCategory({ kind: "file", name: "setup.exe" })).toBe("executable");
    expect(resolveFileIconCategory({ kind: "file", name: "Inter.woff2" })).toBe("font");
  });

  it("无扩展名时按 MIME 类型回退，未知类型回退到默认 file", () => {
    expect(resolveFileIconCategory({ kind: "file", name: "blob", mimeType: "image/png" })).toBe(
      "image"
    );
    expect(
      resolveFileIconCategory({ kind: "file", name: "doc", mimeType: "application/pdf" })
    ).toBe("pdf");
    expect(resolveFileIconCategory({ kind: "file", name: "Makefile" })).toBe("file");
    expect(resolveFileIconCategory({ kind: "file", name: ".gitignore" })).toBe("file");
  });
});

describe("resolveFileIconUrl", () => {
  it("为文件夹（闭合/展开）与各类文件返回本地 SVG URL", () => {
    const closedFolder = resolveFileIconUrl({ kind: "directory", name: "项目" }, false);
    const openFolder = resolveFileIconUrl({ kind: "directory", name: "项目" }, true);
    const pdf = resolveFileIconUrl({ kind: "file", name: "规划.pdf" });

    expect(closedFolder).toBeTruthy();
    expect(openFolder).toBeTruthy();
    expect(openFolder).not.toBe(closedFolder);
    expect(pdf).toBeTruthy();
  });
});
