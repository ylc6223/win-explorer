import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

export type Rgba = [number, number, number, number];
export type Image = { width: number; height: number; data: Buffer };
export type Direction = "horizontal" | "vertical";
type Segment = { from: number; to: number; rgba: Rgba };

const require = createRequire(import.meta.url);
const {
  PNG,
}: {
  PNG: { sync: { read(data: Buffer): Image; write(image: Image): Buffer } };
} = require("pngjs");

export function readPng(file: string | URL): Image {
  return decodePng(readFileSync(file));
}

export function decodePng(data: Buffer): Image {
  return PNG.sync.read(data);
}

export function encodePng(image: Image): Buffer {
  return PNG.sync.write(image);
}

export function pixelAt(image: Image, x: number, y: number): Rgba {
  if (
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    x < 0 ||
    y < 0 ||
    x >= image.width ||
    y >= image.height
  ) {
    throw new RangeError("坐标必须是图像范围内的整数。");
  }
  const i = (y * image.width + x) * 4;
  return [image.data[i], image.data[i + 1], image.data[i + 2], image.data[i + 3]];
}

export function sample(file: string, x: number, y: number): Rgba {
  return pixelAt(readPng(file), x, y);
}

// 起点和终点均包含在色段中，坐标指向扫描轴上的绝对图像位置。
export function scanPixels(image: Image, x: number, y: number, direction: Direction): Segment[] {
  if (direction !== "horizontal" && direction !== "vertical") {
    throw new RangeError("扫描方向必须是 horizontal 或 vertical。");
  }
  const across = direction === "horizontal";
  const start = across ? x : y;
  const end = across ? image.width : image.height;
  const segments: Segment[] = [{ from: start, to: start, rgba: pixelAt(image, x, y) }];
  for (let p = start + 1; p < end; p++) {
    const rgba = pixelAt(image, across ? p : x, across ? y : p);
    const last = segments[segments.length - 1];
    if (rgba.every((channel, index) => channel === last.rgba[index])) {
      last.to = p;
    } else {
      segments.push({ from: p, to: p, rgba });
    }
  }
  return segments;
}

export function scan(file: string, x: number, y: number, direction: Direction): Segment[] {
  return scanPixels(readPng(file), x, y, direction);
}

export function cropImage(image: Image, x: number, y: number, w: number, h: number): Image {
  if (!Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0) {
    throw new RangeError("裁剪宽高必须是正整数。");
  }
  pixelAt(image, x, y);
  pixelAt(image, x + w - 1, y + h - 1);
  const data = Buffer.alloc(w * h * 4);
  for (let row = 0; row < h; row++) {
    const offset = ((y + row) * image.width + x) * 4;
    image.data.copy(data, row * w * 4, offset, offset + w * 4);
  }
  return { width: w, height: h, data };
}

export function crop(file: string, x: number, y: number, w: number, h: number, out: string): void {
  writeFileSync(out, encodePng(cropImage(readPng(file), x, y, w, h)), { flag: "wx" });
}

function run(args: string[]) {
  const [command, file, x, y, ...rest] = args;
  if (!file || x === undefined || y === undefined) {
    throw new Error("用法：sample FILE X Y | scan FILE X Y DIRECTION | crop FILE X Y W H OUT");
  }
  switch (command) {
    case "sample":
      if (rest.length === 0) return sample(file, Number(x), Number(y));
      break;
    case "scan":
      if (rest.length === 1 && (rest[0] === "horizontal" || rest[0] === "vertical")) {
        return scan(file, Number(x), Number(y), rest[0]);
      }
      break;
    case "crop":
      if (rest.length === 3) {
        crop(file, Number(x), Number(y), Number(rest[0]), Number(rest[1]), rest[2]);
        return;
      }
      break;
  }
  throw new Error("参数不匹配：sample FILE X Y | scan FILE X Y DIRECTION | crop FILE X Y W H OUT");
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const result = run(process.argv.slice(2));
    if (result !== undefined) console.log(JSON.stringify(result));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
