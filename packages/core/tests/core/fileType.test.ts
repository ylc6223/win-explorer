import { describe, expect, it } from "vitest";
import { formatItemType } from "../../src/core/fileType.js";
import { dir, file } from "../helpers/controlledAdapter.js";

describe("文件类型名称", () => {
  it.each([
    ["report.PDF", "PDF 文档"],
    ["readme.txt", "文本文档"],
    ["data.parquet", "PARQUET 文件"],
    ["archive.tar.gz", "GZ 压缩文件"],
    ["LICENSE", "文件"],
    [".gitignore", "文件"],
    ["note.", "文件"],
  ])("根据文件名 %s 显示 %s", (name, label) => {
    expect(formatItemType(file(`/${name}`))).toBe(label);
  });

  it("带后缀的目录仍显示为文件夹", () => {
    expect(formatItemType(dir("/docs.pdf"))).toBe("文件夹");
  });
});
