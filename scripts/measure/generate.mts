import { readFileSync, writeFileSync } from "node:fs";
import { pixelAt, readPng, scanPixels } from "./pixels.mts";
import type { Direction, Image, Rgba } from "./pixels.mts";

type Rect = { X: number; Y: number; Width: number; Height: number };
type Element = {
  Name: string | null;
  ClassName: string | null;
  AutomationId: string | null;
  ControlType: string | null;
  IsOffscreen: boolean;
  BoundingRectangle: Rect | null;
};
type Tree = {
  Build: string;
  DisplayVersion: string;
  Dpi: number;
  Window: Rect;
  Image: Rect;
  Elements: Element[];
};

const root = new URL("../../docs/measurements/explorer-24h2/", import.meta.url);
const treeCache = new Map<string, Tree>();
const imageCache = new Map<string, Image>();
function tree(name: string): Tree {
  const cached = treeCache.get(name);
  if (cached) return cached;
  const json = readFileSync(new URL(`uia/${name}.json`, root), "utf8");
  const result: Tree = JSON.parse(json.replace(/^\uFEFF/, ""));
  treeCache.set(name, result);
  return result;
}

function image(name: string): Image {
  const cached = imageCache.get(name);
  if (cached) return cached;
  const decoded = readPng(new URL(`screenshots/${name}.png`, root));
  const info = tree(name);
  if (
    info.Build !== baseline.Build ||
    info.DisplayVersion !== baseline.DisplayVersion ||
    info.Dpi !== baseline.Dpi ||
    decoded.width !== info.Image.Width ||
    decoded.height !== info.Image.Height
  ) {
    throw new Error(`PNG 与控件树的采集元数据不一致：${name}`);
  }
  imageCache.set(name, decoded);
  return decoded;
}

function control(name: string, fields: Partial<Element>): Rect {
  const item = tree(name).Elements.find(
    (e) =>
      !e.IsOffscreen &&
      e.BoundingRectangle &&
      Object.entries(fields).every(([key, v]) => e[key as keyof Element] === v)
  );
  if (!item?.BoundingRectangle) throw new Error(`${name} 缺少控件 ${JSON.stringify(fields)}`);
  return item.BoundingRectangle;
}

function id(n: string, value: string) {
  return control(n, { AutomationId: value });
}
function cls(n: string, value: string) {
  return control(n, { ClassName: value });
}
function named(n: string, type: string, name: string) {
  return control(n, { ControlType: `ControlType.${type}`, Name: name });
}
function size(rect: Rect) {
  return { width: rect.Width, height: rect.Height };
}
function rect({ X, Y, Width, Height }: Rect) {
  return { x: X, y: Y, width: Width, height: Height };
}

function offset(n: string) {
  const { Window: w, Image: i } = tree(n);
  return { x: w.X - i.X, y: w.Y - i.Y };
}
function rgb(rgba: Rgba) {
  return `#${rgba
    .slice(0, 3)
    .map((c) => c.toString(16).padStart(2, "0"))
    .join("")}`;
}
function color(n: string, x: number, y: number) {
  const o = offset(n);
  return rgb(pixelAt(image(n), x + o.x, y + o.y));
}
function span(n: string, x: number, y: number, direction: Direction) {
  const o = offset(n);
  const run = scanPixels(image(n), x + o.x, y + o.y, direction)[0];
  return run.to - run.from + 1;
}

// 浅色底板上可辨的字形范围。保留采样阈值以便复查抗锯齿边缘。
function ink(n: string, x: number, y: number, width: number, height: number, threshold = 245) {
  const o = offset(n);
  const png = image(n);
  let left = x + width;
  let right = x - 1;
  let top = y + height;
  let bottom = y - 1;
  for (let row = y; row < y + height; row++) {
    for (let col = x; col < x + width; col++) {
      const [r, g, b] = pixelAt(png, col + o.x, row + o.y);
      if (Math.min(r, g, b) >= threshold) continue;
      left = Math.min(left, col);
      right = Math.max(right, col);
      top = Math.min(top, row);
      bottom = Math.max(bottom, row);
    }
  }
  if (right < left || bottom < top) throw new Error(`${n} 未找到字形像素`);
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

function corner(n: string, x: number, y: number, insideX: number, rows: number) {
  const o = offset(n);
  return Array.from({ length: rows }, (_, i) => {
    const runs = scanPixels(image(n), x + o.x, y + i + o.y, "horizontal");
    const edge = runs.find((run) => run.from <= insideX + o.x && run.to >= insideX + o.x);
    if (!edge) throw new Error(`${n} 缺少圆角扫描参考色段`);
    return edge.from - o.x - x;
  });
}

function metric<T>(value: T, source: string, note?: string) {
  return { value, source, ...(note ? { note } : {}) };
}
function missing(source: string, note: string) {
  return metric(null, source, note);
}
function uia<T>(n: string, value: T, method: string, note?: string) {
  return metric(value, `${n}.png / uia/${n}.json，${method}`, note);
}
function swatch(n: string, x: number, y: number, note?: string) {
  return metric(color(n, x, y), `${n}.png，采样窗口相对坐标 (${x}, ${y})`, note);
}
function density<T>(normal: T, compact: T, source: string, note?: string) {
  return { normal, compact, source, ...(note ? { note } : {}) };
}

const normal = "01-details";
const compact = "compact-01-details";
const dark = "dark-01-details";
const deep = "05-navpane-deep";
const deepCompact = "compact-05-navpane-deep";
const deepDark = "dark-05-navpane-deep";
const tabs = "12-tabs";
const darkTabs = "dark-12-tabs";
const context = "09-context-menu";
const darkContext = "dark-09-context-menu";
const create = "08-new-menu";
const breadcrumb = "07-breadcrumb-dropdown";
const large = "04-large-icons";
const selected = "02-details-select-hover";
const inactive = "03-details-inactive";
const addressEdit = "06-address-edit";
const narrow = "13-narrow";
const baseline = tree(normal);

function row(n: string, name: string) {
  return named(n, "ListItem", name);
}
function nav(n: string, name: string) {
  return named(n, "TreeItem", name);
}
function rowPitch(n: string) {
  return row(n, "图片").Y - row(n, "空文件夹").Y;
}
function navPitch(n: string) {
  return nav(n, "2026").Y - nav(n, "项目资料").Y;
}
function navIndent(n: string) {
  const nodes = ["WE-Test", "项目资料", "2026", "设计稿", "终版"].map((name) => nav(n, name));
  return nodes.slice(1).map((node, index) => node.X - nodes[index].X);
}
function arrow(n: string, x: number, rowTop: number, rowHeight: number) {
  const bounds = ink(n, x, rowTop, 15, rowHeight);
  return { ...bounds, rowTopOffset: bounds.y - rowTop };
}
function menu(n: string, name: string) {
  return named(n, "MenuItem", name);
}
function layout(n: string, panel: Rect, item: Rect, last: Rect) {
  return uia(
    n,
    {
      left: item.X - panel.X,
      top: item.Y - panel.Y,
      right: panel.X + panel.Width - item.X - item.Width,
      bottom: panel.Y + panel.Height - last.Y - last.Height,
    },
    "MenuFlyout 边界减去首末项边界"
  );
}

const navControls = ["backButton", "forwardButton", "upButton", "refreshButton"];
const navigation = navControls.map((name) => id(normal, name));
function commandButtons(n: string) {
  const bar = id(n, "FileExplorerCommandBar");
  return tree(n).Elements.flatMap((e) => {
    const box = e.BoundingRectangle;
    if (
      e.IsOffscreen ||
      e.ControlType !== "ControlType.Button" ||
      !box ||
      box.Y !== bar.Y ||
      box.Height !== bar.Height
    )
      return [];
    return [{ name: e.Name?.replace(/\u200b/g, ""), ...rect(box) }];
  });
}
function sharedGeometry(n: string) {
  return {
    tabBar: rect(id(n, "TabView")),
    tab: rect(named(n, "TabItem", "WE-Test")),
    closeTab: rect(id(n, "CloseButton")),
    addTab: rect(id(n, "AddButton")),
    navigation: navControls.map((name) => rect(id(n, name))),
    address: rect(named(n, "Edit", "地址栏")),
    search: rect(id(n, "FileExplorerSearchBox")),
    commandBar: rect(id(n, "FileExplorerCommandBar")),
    commandButtons: commandButtons(n),
    statusBar: rect(id(n, "StatusBarModuleInner")),
    statusViewButtons: ["ViewMode_Details", "ViewMode_LargeIcons"].map((name) => rect(id(n, name))),
  };
}
function sharedColors(n: string) {
  return {
    activeTab: color(n, 160, 24),
    address: color(n, 900, 64),
    search: color(n, 970, 70),
    commandBar: color(n, 900, 110),
    detailsView: color(n, 900, 250),
    statusBar: color(n, 900, 780),
  };
}
const columnIds = [
  "System.ItemNameDisplay",
  "System.DateModified",
  "System.ItemTypeText",
  "System.Size",
];
const columns = columnIds.map((automationId) =>
  control(normal, { ControlType: "ControlType.SplitButton", AutomationId: automationId })
);
const header = named(normal, "Header", "标题");
const status = id(normal, "StatusBarModuleInner");
const statusValue = id(normal, "PropertyValue");
const statusFirst = id(selected, "System.StatusBarViewItemCount");
const statusNext = id(selected, "System.StatusBarSelectedItemCount");
const activeTab = named(tabs, "TabItem", "图片");
const address = named(normal, "Edit", "地址栏");
const crumbDesktop = named(normal, "Text", "桌面");
const desktopButton = tree(normal).Elements.find(
  (e) =>
    !e.IsOffscreen &&
    e.AutomationId === "PART_ItemButton" &&
    e.BoundingRectangle?.X === named(normal, "SplitButton", "桌面").X
)?.BoundingRectangle;
if (!desktopButton) throw new Error("缺少桌面面包屑主体按钮");
const homeTree = nav(normal, "主文件夹");
const homeTreeCompact = nav(compact, "主文件夹");
const navPane = cls(normal, "SysTreeView32");
const navPaneCompact = cls(compact, "SysTreeView32");
const newPanel = cls(create, "MenuFlyout");
const newFirst = menu(create, "文件夹");
const newNext = menu(create, "快捷方式");
const crumbPanel = cls(breadcrumb, "MenuFlyout");
const crumbItem = menu(breadcrumb, "设计稿");
const contextBar = control(context, {
  ControlType: "ControlType.Menu",
  ClassName: "ApplicationBar",
});
const contextFirst = menu(context, "打开");
const contextNext = menu(context, "打开方式");
const subPanel = cls(context, "MenuFlyout");
const subFirst = menu(context, "记事本");
const fileCell = row(large, "空文件夹");
const longCell = tree(large).Elements.find(
  (e) =>
    !e.IsOffscreen &&
    e.ControlType === "ControlType.ListItem" &&
    e.Name?.startsWith("这是一个非常非常长的文件名")
);
if (!longCell?.BoundingRectangle) throw new Error("缺少大图标长文件名选中项");
const longBounds = longCell.BoundingRectangle;
const palette = "原始 PNG 上的屏幕合成色，随材质、背景与采样点变化。";
const both = `${normal}.png 与 ${compact}.png 的同名 UIA 树，`;
const deepBoth = `${deep}.png 与 ${deepCompact}.png 的同名 UIA/MSAA 树或原始像素，`;

const metrics = {
  meta: {
    build: `10.0.${baseline.Build}`,
    displayVersion: baseline.DisplayVersion,
    scale: (baseline.Dpi * 100) / 96,
    units: "几何为物理 px，颜色为截图中的 sRGB 十六进制",
    source:
      "01-details.png / uia/01-details.json 的 Build、DisplayVersion、Dpi；完整 Windows 版本前缀见 README.md",
  },
  windowTabs: {
    windowCornerRadius: missing(
      "08-new-menu.png，窗口左上角以 (100,100) 为原点检查抗锯齿",
      "圆角、墙纸与 DWM 阴影已合成，无法可靠反推窗口半径。"
    ),
    windowCornerInset: metric(
      corner(create, 0, 1, 16, 4),
      "08-new-menu.png，窗口相对 y=1–4 从 x=0 横扫，取覆盖 x=16 的连续色段起点"
    ),
    tabBarHeight: uia(normal, id(normal, "TabView").Height, "TabView 高度"),
    tabSize: uia(
      tabs,
      ["WE-Test", "文档", "图片"].map((name) => ({ name, ...size(named(tabs, "TabItem", name)) })),
      "三枚可见 TabItem 的边界"
    ),
    tabCornerRadius: missing(
      "12-tabs.png，活动标签的左上角 (488–500, 8–15) 横向扫描",
      "抗锯齿与 Mica 阴影叠加，保留轮廓实测，未反推名义半径。"
    ),
    tabTopLeftContour: metric(
      corner(tabs, activeTab.X, activeTab.Y, 500, 8),
      "12-tabs.png，活动标签自 x=485 起按 y=8–15 逐行扫描，取覆盖 x=500 的连续色段起点相对于 x=485 的距离"
    ),
    iconTextGap: metric(
      43 - 33,
      "01-details.png，WE-Test 标签可见图标 x=17–32，文字首个深色像素 x=43；两者之间的空列",
      "按画出来的字形测量。"
    ),
    closeButton: uia(tabs, size(id(tabs, "CloseButton")), "可见 CloseButton"),
    addButton: uia(tabs, size(id(tabs, "AddButton")), "AddButton"),
    captionButtonSize: missing(
      "01-details.png 与同名 UIA 树，检查标题栏右端",
      "控件树未返回系统标题按钮，静止截图只能定位字形。"
    ),
    captionGlyphs: metric(
      { minimize: [10, 1], maximize: [10, 10], close: [10, 10], centerSpacing: [45, 46] },
      "01-details.png，标题栏 x=1146–1273、y=8–25 内逐行扫描深色符号，宽×高及中心 x 差"
    ),
    selectedBackground: swatch(tabs, 600, 23, palette),
    hoverBackground: missing(
      "12-tabs.png，第二标签内部 (365,23) 与上方 (365,5) 同列采样",
      "两点均为 #d7d9e7，且浅色悬停状态自检存疑。"
    ),
  },
  navigation: {
    rowHeight: metric(
      id(normal, "FileExplorerCommandBar").Y -
        id(normal, "TabView").Y -
        id(normal, "TabView").Height,
      "01-details.png / uia/01-details.json，TabView 底边 y=40 至命令栏起点 y=89；末行是分隔线"
    ),
    buttons: uia(
      normal,
      navigation.map((box, i) => ({ id: navControls[i], ...rect(box) })),
      "后退、前进、上一级、刷新 AutomationId"
    ),
    buttonGap: uia(
      normal,
      navigation.slice(1).map((box, i) => box.X - navigation[i].X - navigation[i].Width),
      "相邻按钮控件边缘差"
    ),
    addressSize: uia(normal, size(address), "地址栏 Edit"),
    addressRadius: missing(
      "01-details.png，地址栏角点 (202–213,48–56) 横向扫描",
      "浅色透底渐变无法稳定识别名义圆角。"
    ),
    addressCornerInset: metric(
      corner(normal, address.X, address.Y, 216, 5),
      "01-details.png，地址栏自 x=202 起按 y=48–52 横扫，取覆盖 x=216 的连续色段起点相对于 x=202 的距离"
    ),
    addressBackground: swatch(normal, 900, 64, palette),
    addressBorder: missing(
      "01-details.png，x=900、y=45–83 扫描，普通地址栏上下边",
      "该截面只见底板与外部材质的颜色切换，未发现可单独量取的描边。"
    ),
    breadcrumbPadding: uia(
      normal,
      {
        left: crumbDesktop.X - desktopButton.X,
        right: desktopButton.X + desktopButton.Width - crumbDesktop.X - crumbDesktop.Width,
      },
      "桌面面包屑的 PART_ItemButton 与其 TextBlock 的左右边界差"
    ),
    breadcrumbGlyphGap: metric(
      { left: 9, right: 8 },
      "01-details.png，桌面段边界 x=695–739 到墨迹区 x=704–731 的空列"
    ),
    breadcrumbChevron: uia(
      normal,
      { control: size(id(normal, "PART_ChevronButton")), glyph: { width: 4, height: 8 } },
      "箭头按钮边界；桌面箭头 x=750–753、y=60–67 的深色字形截面"
    ),
    searchSize: uia(
      normal,
      size(id(normal, "FileExplorerSearchBox")),
      "AutoSuggestBox 的边界；仅适用 1280 px 窗口"
    ),
    narrowSearchSize: uia(
      narrow,
      size(id(narrow, "FileExplorerSearchBox")),
      "700 px 窗口的 AutoSuggestBox"
    ),
    editState: uia(
      addressEdit,
      {
        ...rect(named(addressEdit, "Edit", "地址栏")),
        background: color(addressEdit, 900, 72),
        topEdge: color(addressEdit, 209, 48),
        focusUnderline: color(addressEdit, 900, 78),
        underlineHeight: span(addressEdit, 900, 78, "vertical"),
      },
      "Edit 边界及 x=900、209 的垂直像素扫描，核对底色、顶边及焦点底线"
    ),
  },
  commandBar: {
    height: uia(normal, id(normal, "FileExplorerCommandBar").Height, "主命令栏 ApplicationBar"),
    buttons: uia(normal, commandButtons(normal), "命令栏 ApplicationBar 同高的 Button 边界"),
    buttonIcons: metric(
      Object.entries({
        create: 25,
        cut: 123,
        copy: 171,
        paste: 219,
        rename: 267,
        share: 315,
        delete: 363,
        sort: 414,
        view: 502,
        overflow: 598,
        details: 1193,
      }).map(([button, x]) => ({ button, ...ink(normal, x - 10, 100, 20, 25) })),
      "01-details.png，以各图标中心为起点，在 x±10、y=100–124 内扫描可见字形像素边界"
    ),
    buttonGap: uia(
      normal,
      {
        cutToCopy: 151 - 143,
        copyToPaste: 199 - 191,
        deleteToSort: id(normal, "SortAndGroupButton").X - 383,
      },
      "相邻按钮控件的空列；前两项不跨分组"
    ),
    separators: metric(
      {
        x: [389, 572],
        height: 128 - 97 + 1,
        width: 1,
        centerColor: color(normal, 389, 100),
      },
      "01-details.png，x=389 和 x=572 垂直扫描；y=97–128 含两个较浅端点"
    ),
    overflow: uia(narrow, rect(id(narrow, "MoreButton")), "700 px 窗口的 MoreButton"),
  },
  navPane: {
    width: density(navPane.Width, navPaneCompact.Width, `${both}SysTreeView32 的边界宽度`),
    regionToContent: uia(
      normal,
      cls(normal, "UIItemsView").X - navPane.X,
      "导航控件左缘至内容区左缘，包含分隔区域"
    ),
    rowHeight: density(
      navPitch(deep),
      navPitch(deepCompact),
      `${deepBoth}项目资料与 2026 的行顶差`
    ),
    levelIndent: density(
      navIndent(deep),
      navIndent(deepCompact),
      `${deepBoth}WE-Test → 项目资料 → 2026 → 设计稿 → 终版的 MSAA 文字框 X 差`
    ),
    disclosure: density(
      arrow(deep, 60, nav(deep, "项目资料").Y, navPitch(deep)),
      arrow(deepCompact, 56, nav(deepCompact, "项目资料").Y, navPitch(deepCompact)),
      `${deepBoth}项目资料展开箭头水平及垂直像素包围盒，X 为窗口坐标`
    ),
    iconLeftInset: density(
      35 - navPane.X,
      27 - navPaneCompact.X,
      `${both}主文件夹图标中心行扫描，常规 y=158、紧凑 y=152；扣除导航窗格起点 x=3`
    ),
    iconTextGap: density(
      105 - 99,
      97 - 91,
      `${deepBoth}项目资料中心行像素，常规 y=600，紧凑 y=652；文件夹图标末端到文字首像素之间的空列`
    ),
    rootLabelInset: density(
      homeTree.X - navPane.X,
      homeTreeCompact.X - navPaneCompact.X,
      `${both}MSAA 主文件夹文字框距导航控件左缘`
    ),
    selectedBackground: density(
      color(deep, 65, 691),
      color(deepCompact, 65, 723),
      `${deepBoth}终版选中行无文字处取样 (65,691) / (65,723)`
    ),
    selectedBorder: density(
      color(deep, 65, 680),
      color(deepCompact, 65, 712),
      `${deepBoth}终版选中行顶部取样 (65,680) / (65,712)`
    ),
    selectedRadius: missing(
      `${deepBoth}终版左上角 x=3–7 与行顶部相邻像素`,
      "边缘存在极小的抗锯齿过渡，无法确定名义半径。"
    ),
    selectedCornerAntialias: density(
      1,
      1,
      `${deepBoth}终版顶部 y=680/712，x=3 为过渡色、从 x=4 起为完整描边`
    ),
    selectionIndicator: missing(
      `${deepBoth}终版行左缘 x=2–12 逐行扫描`,
      "当前采集状态只有包围整行的描边，未观察到独立的左侧指示条。"
    ),
    hoverBackground: density(
      color(deep, 70, 662),
      color(deepCompact, 70, 698),
      `${deepBoth}设计稿悬停行无文字处 (70,662) / (70,698)`
    ),
    groupDivider: density(
      {
        x: 11,
        y: [254, 478],
        width: span(normal, 11, 254, "horizontal"),
        height: 1,
        color: color(normal, 11, 254),
      },
      {
        x: 11,
        y: [224, 392],
        width: span(compact, 11, 224, "horizontal"),
        height: 1,
        color: color(compact, 11, 224),
      },
      `${both}x=20 附近找水平分组线，再从 x=11 横扫其完整色段`
    ),
  },
  details: {
    background: swatch(normal, 900, 250),
    contentRadius: missing(
      "01-details.png，项目视图左上角 (158–168,135–143) 的像素截面",
      "同色邻接，无法分离内容底板角形。"
    ),
    headerHeight: density(
      header.Height,
      named(compact, "Header", "标题").Height,
      `${both}UIViewHeader 边界`
    ),
    columnDivider: density(
      { width: 1, height: span(normal, 432, 136, "vertical"), color: color(normal, 432, 158) },
      { width: 1, height: span(compact, 432, 136, "vertical"), color: color(compact, 432, 158) },
      `${both}名称列右缘 x=432，扫描 y=136 起的连续色段`
    ),
    columnWidths: density(
      columns.map((c) => c.Width),
      columnIds.map(
        (AutomationId) =>
          control(compact, { ControlType: "ControlType.SplitButton", AutomationId }).Width
      ),
      `${both}名称、修改日期、类型、大小四个可见表头的边界`
    ),
    rowHeight: density(
      rowPitch(normal),
      rowPitch(compact),
      `${both}空文件夹与图片区的 ListItem 上沿差`,
      "为行距。紧凑布局中 UIA 边界重叠 1 px。"
    ),
    rowBoundsHeight: density(
      row(normal, "空文件夹").Height,
      row(compact, "空文件夹").Height,
      `${both}空文件夹 ListItem 自身的控件边界高度`
    ),
    iconTextGap: density(
      215 - 210,
      215 - 210,
      `${both}空文件夹图标最右非背景 x=209，文字最左深色像素 x=215；常规 y=170–191，紧凑 y=169–189`
    ),
    selectedBackground: swatch(selected, 300, 489),
    selectedBorder: swatch(selected, 300, 477, "此采样包含焦点行黑色描边。"),
    hoverBackground: swatch(selected, 300, 321),
    hoverBorder: missing(
      "02-details-select-hover.png，汇报行 x=300、y=309–332 纵扫",
      "上下边和内部同色，未见独立描边。"
    ),
    inactiveSelectedBackground: swatch(inactive, 300, 321),
    inactiveSelectedBorder: swatch(inactive, 300, 309, "这是三项失焦多选中带焦点轮廓的汇报行。"),
  },
  largeIcons: {
    cellSize: uia(large, size(fileCell), "空文件夹普通图标项 ListItem 的控件边界"),
    cellPitch: uia(
      large,
      {
        horizontal: row(large, "图片").X - fileCell.X,
        vertical: row(large, "演示视频").Y - fileCell.Y,
      },
      "相邻列与相邻行的控件起点差"
    ),
    iconSize: metric(
      { width: 84, height: 67 },
      "04-large-icons.png，对空文件夹单元格图标区 [175–279,142–239] 搜索与白底差值至少 12 的像素包围盒",
      "是文件夹图标的有色像素范围。图像资产可能自带透明留白。"
    ),
    iconTextGap: metric(
      243 - 223,
      "04-large-icons.png，空文件夹图标末行 y=222，显示文字首行 y=243，差值扣除图标末行"
    ),
    wrappedLines: metric(
      4,
      "04-large-icons.png，长 PDF 文件名区域 x=514–602 对较深像素按 Y 分段，362–372、379–389、396–406、413–423"
    ),
    selectionBox: uia(
      large,
      {
        ...rect(longBounds),
        fill: color(large, 507, 300),
        border: color(large, 505, 300),
        borderWidth: span(large, 505, 300, "horizontal"),
      },
      "长 PDF 项 ListItem 及 y=300 横扫其左缘，核对边框与局部填充"
    ),
  },
  statusBar: {
    height: uia(normal, status.Height, "StatusBarModuleInner 边界"),
    textLeftInset: uia(
      normal,
      statusValue.X - status.X,
      "首个 PropertyValue 边界距状态栏起点",
      "PNG 上首个文字深色像素 x=16，距状态栏起点 15 px。"
    ),
    segmentGap: uia(
      selected,
      {
        groups: statusNext.X - statusFirst.X - statusFirst.Width,
        textControls: 88 - (statusValue.X + statusValue.Width),
      },
      "已选一项时首段和下一段的组边界及文字控件边界"
    ),
    viewButtons: uia(
      normal,
      {
        details: size(id(normal, "ViewMode_Details")),
        largeIcons: size(id(normal, "ViewMode_LargeIcons")),
      },
      "右侧两个 RadioButton 边界"
    ),
  },
  overlays: {
    context: {
      radius: missing(
        "09-context-menu.png，(218,405) 起左上圆角逐行扫描",
        "阴影、半透明背景和字体覆盖导致名义圆角无法独立确认。"
      ),
      cornerInset: metric(
        corner(context, contextBar.X, contextBar.Y, 231, 5),
        "09-context-menu.png，右键菜单自 (218,405) 按行横扫，覆盖 x=231 的连续色段起点相对于 x=218 的距离"
      ),
      padding: uia(
        context,
        {
          horizontal: contextFirst.X - contextBar.X,
          quickTop: menu(context, "剪切").Y - contextBar.Y,
        },
        "快捷栏外框与首个普通菜单项左缘、快捷按钮顶边的间距"
      ),
      itemHeight: uia(context, contextFirst.Height, "打开菜单项高度"),
      itemPitch: uia(context, contextNext.Y - contextFirst.Y, "打开与打开方式相邻项顶边差"),
      iconColumn: uia(
        context,
        id(context, "OverflowTextLabel").X - contextFirst.X,
        "首个普通项起点到 OverflowTextLabel 起点",
        "此值包含图标前后空隙。"
      ),
      separator: metric(
        {
          height: span(context, 520, 664, "vertical"),
          width: span(context, 223, 664, "horizontal"),
          color: color(context, 520, 664),
        },
        "09-context-menu.png，属性与询问 Copilot 之间，按 y=664 的连续色段测量"
      ),
      quickButtons: uia(
        context,
        {
          bar: size(contextBar),
          buttons: ["剪切", "复制", "重命名", "共享", "删除"].map((name) =>
            size(menu(context, name))
          ),
          horizontalGap:
            menu(context, "复制").X - menu(context, "剪切").X - menu(context, "剪切").Width,
        },
        "快捷栏及五个快捷菜单项的边界"
      ),
      background: swatch(context, 520, 580, palette),
      hoverBackground: swatch(context, 520, 510, palette),
      submenuPadding: layout(context, subPanel, subFirst, menu(context, "选择其他应用")),
      submenuItemHeight: uia(context, subFirst.Height, "打开方式子菜单的记事本项"),
      submenuBackground: swatch(context, 700, 561, palette),
    },
    dropdown: {
      radius: missing(
        "07-breadcrumb-dropdown.png 与 08-new-menu.png，MenuFlyout 左上角横向扫描",
        "有效像素轮廓受合成和阴影影响，无法确认绝对半径。"
      ),
      cornerInsets: metric(
        {
          new: corner(create, newPanel.X, newPanel.Y, 20, 5),
          breadcrumb: corner(breadcrumb, crumbPanel.X, crumbPanel.Y, 772, 5),
        },
        "08-new-menu.png 与 07-breadcrumb-dropdown.png，从 UIA 面板左上角逐行扫描，记录穿过参考列 x=20/772 的连续色段起点"
      ),
      newPadding: layout(create, newPanel, newFirst, menu(create, "压缩(zipped)文件夹")),
      newItemHeight: uia(create, newFirst.Height, "新建菜单文件夹项"),
      newItemPitch: uia(create, newNext.Y - newFirst.Y, "文件夹与快捷方式项顶边差"),
      newIconColumn: metric(
        51 - newFirst.X,
        "08-new-menu.png / uia/08-new-menu.json，文件夹项 x=12；首个文字深色像素 x=51；包含图标两侧空隙"
      ),
      newBackground: swatch(create, 165, 210, palette),
      newBorder: swatch(create, 165, 141, palette),
      breadcrumbPadding: layout(breadcrumb, crumbPanel, crumbItem, crumbItem),
      breadcrumbItemHeight: uia(breadcrumb, crumbItem.Height, "面包屑下拉的设计稿项"),
      breadcrumbBackground: swatch(breadcrumb, 830, 95, palette),
      divider: missing(
        "07-breadcrumb-dropdown.png 与 08-new-menu.png，逐项检查菜单项间的像素",
        "两个下拉样本的菜单项之间均未出现独立分隔线。"
      ),
    },
    rename: uia(
      "10-rename",
      {
        ...rect(cls("10-rename", "UIRenameTextElement")),
        border: color("10-rename", 211, 435),
        background: color("10-rename", 265, 435),
        selection: color("10-rename", 215, 435),
      },
      "UIRenameTextElement 边界，加上 y=435 水平扫描编辑框描边、背景与文字选择色"
    ),
    marquee: metric(
      {
        border: color("11-marquee", 900, 376),
        borderWidth: span("11-marquee", 900, 376, "vertical"),
        fill: color("11-marquee", 900, 400),
      },
      "11-marquee.png，x=900 无文件行遮挡；外描边 y=376、内部 y=377–524",
      "填充为白色内容背景上的合成像素。"
    ),
  },
  typography: {
    fontSize: missing(
      "01-details.png、04-large-icons.png、07-breadcrumb-dropdown.png、09-context-menu.png 和 06-address-edit.png 的字形截面",
      "UIA 树未提供字号、行框或字体属性，单张位图的像素高度不足以反解字体字号和基线。"
    ),
    glyphHeights: metric(
      {
        tabLatin: 9,
        navigationCjk: 12,
        navigationTreeCjk: 11,
        commandCjk: 12,
        headerCjk: 11,
        detailsCjk: 11,
        largeIconsCjk: 11,
        statusMixed: 11,
        contextMenuCjk: 12,
        addressEditPath: 13,
      },
      "01-details.png（标签 y=20–28、面包屑 58–69、导航树 152–162、命令 107–118、表头 144–154、首行 176–186、状态栏 780–790），04-large-icons.png（243–253），09-context-menu.png（478–489），06-address-edit.png（59–71）；逐行扫描文字墨迹，含两端"
    ),
  },
  sharedDensity: {
    geometry: density(
      sharedGeometry(normal),
      sharedGeometry(compact),
      `${both}标签、导航行、命令栏和状态栏中两个密度都可见的控件边界`
    ),
    colors: density(
      sharedColors(normal),
      sharedColors(compact),
      `${normal}.png 与 ${compact}.png，活动标签、地址、搜索、命令栏、详情区和状态栏分别采样 (160,24)、(900,64)、(970,70)、(900,110)、(900,250)、(900,780)`
    ),
  },
  dark: {
    tabSelected: swatch(darkTabs, 600, 23, palette),
    tabHover: swatch(darkTabs, 365, 23, palette),
    tabBarBackground: swatch(darkTabs, 365, 5, palette),
    addressBackground: swatch(dark, 900, 64, palette),
    searchBackground: swatch(dark, 970, 70, palette),
    navigationDivider: swatch(dark, 950, 88),
    commandBarBackground: swatch(dark, 900, 110),
    commandBottomDivider: swatch(dark, 950, 135),
    navBackground: swatch(dark, 100, 740),
    navSelection: swatch(deepDark, 65, 691),
    navSelectionBorder: swatch(deepDark, 65, 680),
    navHover: swatch(deepDark, 70, 662),
    navDivider: swatch(dark, 11, 254),
    contentBackground: swatch(dark, 900, 250),
    columnDivider: swatch(dark, 432, 158),
    statusBackground: swatch(dark, 900, 780),
    contextBackground: swatch(darkContext, 520, 580, palette),
    contextHover: swatch(darkContext, 520, 510, palette),
    contextDivider: swatch(darkContext, 520, 664),
    submenuBackground: swatch(darkContext, 700, 561, palette),
    detailsSelectionStates: missing(
      `${dark}.png 与 ${darkContext}.png`,
      "无与 02/03 同条件的深色列表选中、悬停和失焦多选。右键菜单图受菜单焦点影响。"
    ),
    uncapturedStates: missing(
      "阶段 0 深色截图清单：dark-01-details.png、dark-05-navpane-deep.png、dark-09-context-menu.png、dark-12-tabs.png",
      "本批次深色没有地址编辑、新建菜单、重命名、框选和大图标视图。"
    ),
    geometryCheck: uia(
      dark,
      {
        headerHeight: named(dark, "Header", "标题").Height,
        rowPitch: rowPitch(dark),
        navRowHeight: navPitch(deepDark),
      },
      "表头边界与详细信息相邻行间距；dark-05-navpane-deep.png 的 MSAA 项目资料和 2026 行顶差"
    ),
  },
};

writeFileSync(new URL("metrics.json", root), `${JSON.stringify(metrics, null, 2)}\n`);
