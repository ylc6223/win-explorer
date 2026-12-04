import type { Image } from "./pixels.mts";

export type Box = { x: number; y: number; width: number; height: number };
export type Region = "navigation" | "command" | "sidebar" | "content" | "status";
export const REGIONS = ["navigation", "command", "sidebar", "content", "status"] as const;

type NativeBounds = { X: number; Y: number; Width: number; Height: number };
interface Element {
  ControlType: string | null;
  ClassName: string | null;
  AutomationId: string | null;
  Name: string | null;
  IsOffscreen: boolean;
  BoundingRectangle: NativeBounds | null;
}

export interface NativeCapture {
  Build: string;
  DisplayVersion: string;
  Dpi: number;
  Window: NativeBounds;
  Image: NativeBounds & { FullScreen: boolean };
  Elements: Element[];
}

type VisibleElement = Element & { BoundingRectangle: NativeBounds };

export function boxOf(bounds: NativeBounds): Box {
  const x = Math.round(bounds.X);
  const y = Math.round(bounds.Y);
  return {
    x,
    y,
    width: Math.round(bounds.X + bounds.Width) - x,
    height: Math.round(bounds.Y + bounds.Height) - y,
  };
}

function visible(capture: NativeCapture): VisibleElement[] {
  return capture.Elements.filter(
    (e): e is VisibleElement => !e.IsOffscreen && e.BoundingRectangle !== null
  );
}

function intersection(a: Box, b: Box): Box {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return {
    x,
    y,
    width: Math.min(a.x + a.width, b.x + b.width) - x,
    height: Math.min(a.y + a.height, b.y + b.height) - y,
  };
}

function inset(box: Box, x: number, y: number): Box {
  return { x: box.x + x, y: box.y + y, width: box.width - 2 * x, height: box.height - 2 * y };
}

export function nativeRegions(capture: NativeCapture): Record<Region, Box | undefined> {
  const list = visible(capture);
  const bounds = (name: string) => {
    const element = list.find((e) => e.AutomationId === name || e.ClassName === name);
    return element && boxOf(element.BoundingRectangle);
  };
  const tabs = bounds("TabView");
  const primaryCommand = bounds("FileExplorerCommandBar");
  const navigationTop = tabs && tabs.y + tabs.height;
  return {
    navigation:
      navigationTop !== undefined && primaryCommand
        ? {
            x: 0,
            y: navigationTop,
            width: capture.Window.Width,
            height: primaryCommand.y - navigationTop,
          }
        : undefined,
    command: primaryCommand && { ...primaryCommand, x: 0, width: capture.Window.Width },
    sidebar: bounds("SysTreeView32"),
    content: bounds("UIItemsView"),
    status: bounds("StatusBarModuleInner"),
  };
}

function popupBounds(elements: VisibleElement[]): Box[] {
  const panels = elements
    .filter((e) => e.ControlType === "ControlType.Menu" && e.ClassName === "MenuFlyout")
    .map((e) => boxOf(e.BoundingRectangle));
  const quickBar = elements.find(
    (e) => e.ControlType === "ControlType.Menu" && e.ClassName === "ApplicationBar"
  );
  if (quickBar) {
    const quick = boxOf(quickBar.BoundingRectangle);
    const bottom = elements
      .filter((e) => e.ControlType === "ControlType.MenuItem" && e.ClassName === "AppBarButton")
      .reduce(
        (bottom, e) => Math.max(bottom, e.BoundingRectangle.Y + e.BoundingRectangle.Height),
        quick.y + quick.height
      );
    // 主右键菜单在 UIA 里拆成快捷栏和菜单项。底部补齐与实测左右一致的内边距。
    panels.push({ ...quick, height: bottom - quick.y + 6 });
  }
  return panels;
}

function contains(box: Box, x: number, y: number): boolean {
  return x >= box.x && y >= box.y && x < box.x + box.width && y < box.y + box.height;
}

function textBox(element: VisibleElement, navPane: Box | undefined) {
  const box = boxOf(element.BoundingRectangle);
  const { AutomationId: id, ClassName: cls, ControlType: type } = element;
  const name = element.Name?.trim() ?? "";
  if (
    type === "ControlType.Text" &&
    name &&
    !/\p{Co}/u.test(name) &&
    !/ChevronTextBlock|EllipsisTextBlock|GlyphElement/.test(id ?? "")
  ) {
    const tight = box.width <= name.length * 16 + 8;
    const center = box.height <= 32 ? Math.max(0, Math.floor((box.height - 20) / 2)) : 0;
    return { box: tight ? inset(box, -1, center) : box, wholeBox: tight };
  }
  if (type === "ControlType.TreeItem" && name && navPane) {
    // MSAA 横向返回文字框，纵向返回整行。缩到行中部以保留选中描边。
    const trimmed = inset(box, -1, Math.max(0, Math.floor((box.height - 18) / 2)));
    return { box: intersection(trimmed, navPane), behindPopup: true, wholeBox: true };
  }
  if (cls === "UIProperty" && type === "ControlType.Edit") {
    return { box: inset(box, 0, 2), behindPopup: true };
  }
  if (cls === "UIColumnHeader" && name) {
    // 名称列左侧还包含全选框。限制搜索宽度以保留排序及下拉图标。
    const padding = id === "System.ItemNameDisplay" ? 47 : 4;
    return {
      box: {
        ...box,
        x: box.x + padding,
        y: box.y + 4,
        width: name.length * 14 + 8,
        height: box.height - 8,
      },
      behindPopup: true,
    };
  }
  if (cls === "UIRenameTextElement") {
    // 编辑态有反白名字，去掉控件边框和光标所在边缘。
    return { box: inset(box, 2, 3), behindPopup: true };
  }
}

// 紧的文字框直接遮罩。过宽的 UIA 框从主要底色中提取墨迹，避免整行背景被遮掉。
function markText(image: Image, mask: Uint8Array, box: Box, occluders: Box[], wholeBox = false) {
  const clipped = intersection(box, { x: 0, y: 0, width: image.width, height: image.height });
  const endX = clipped.x + clipped.width;
  const endY = clipped.y + clipped.height;
  const rgb = (offset: number) =>
    (image.data[offset] << 16) | (image.data[offset + 1] << 8) | image.data[offset + 2];
  const covered = (x: number, y: number) => occluders.some((popup) => contains(popup, x, y));

  for (let y = clipped.y; y < endY; y++) {
    if (wholeBox) {
      for (let x = clipped.x; x < endX; x++) {
        if (!covered(x, y)) mask[y * image.width + x] = 1;
      }
      continue;
    }
    const colors = new Map<number, number>();
    let seen = 0;
    let max = 0;
    let background = 0;
    for (let x = clipped.x; x < endX; x++) {
      if (covered(x, y)) continue;
      const color = rgb((y * image.width + x) * 4);
      const count = (colors.get(color) ?? 0) + 1;
      colors.set(color, count);
      if (count > max) {
        max = count;
        background = color;
      }
      seen++;
    }
    if (!seen || max * 2 < seen) continue;
    const channels = [background >> 16, (background >> 8) & 255, background & 255];
    for (let x = clipped.x; x < endX; x++) {
      if (covered(x, y)) continue;
      const index = y * image.width + x;
      if (channels.some((bg, channel) => Math.abs(image.data[index * 4 + channel] - bg) >= 12)) {
        // 遮住抗锯齿字符边缘，扩展范围仍限制在文字候选框内。
        for (let yy = Math.max(clipped.y, y - 1); yy <= Math.min(endY - 1, y + 1); yy++) {
          for (let xx = Math.max(clipped.x, x - 1); xx <= Math.min(endX - 1, x + 1); xx++) {
            if (!covered(xx, yy)) mask[yy * image.width + xx] = 1;
          }
        }
      }
    }
  }
}

export function nativeTextMask(capture: NativeCapture, image: Image, filename: string) {
  const elements = visible(capture);
  const occluders = popupBounds(elements);
  const navPane = nativeRegions(capture).sidebar;
  const mask = new Uint8Array(image.width * image.height);
  for (const e of elements) {
    const candidate = textBox(e, navPane);
    if (candidate) {
      markText(
        image,
        mask,
        candidate.box,
        candidate.behindPopup ? occluders : [],
        candidate.wholeBox
      );
    }
  }
  if (filename === "06-address-edit.png") {
    const edit = elements.find((e) => e.ClassName === "TextBox" && e.Name === "地址栏");
    // UIA 未单独提供编辑中的路径文字，避开输入框边线和右端清除按钮。
    if (edit) markText(image, mask, inset(boxOf(edit.BoundingRectangle), 10, 6), []);
  }
  return mask;
}
