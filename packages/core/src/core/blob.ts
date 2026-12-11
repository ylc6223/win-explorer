/**
 * 兼容浏览器、Node.js 与 jsdom 环境的 Blob 读取工具函数
 * （jsdom 中的 Blob 缺少 `text()` / `arrayBuffer()` 方法，因此提供降级实现）。
 */

/** 将 Blob 或字符串读取为 UTF-8 文本 */
export async function blobToText(data: Blob | string): Promise<string> {
  if (typeof data === "string") return data;
  if (typeof data.text === "function") return data.text();
  const buffer = await blobToArrayBuffer(data);
  return new TextDecoder().decode(buffer);
}

/** 将 Blob 读取为 ArrayBuffer（依次尝试原生方法、FileReader 与 Response 降级） */
export async function blobToArrayBuffer(data: Blob): Promise<ArrayBuffer> {
  if (typeof data.arrayBuffer === "function") return data.arrayBuffer();
  if (typeof FileReader !== "undefined") {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.addEventListener("load", () => {
        resolve(reader.result as ArrayBuffer);
      });
      reader.addEventListener("error", () => {
        reject(reader.error ?? new Error("Failed to read blob"));
      });
      // oxlint-disable-next-line unicorn/prefer-blob-reading-methods -- 仅在缺少 Blob#arrayBuffer 时走此降级分支
      reader.readAsArrayBuffer(data);
    });
  }
  return new Response(data).arrayBuffer();
}
