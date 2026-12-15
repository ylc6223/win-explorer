// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FileExplorer } from "../src/index";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function createAddressAdapter() {
  return new MemoryAdapter({
    seed: {
      Documents: {
        Reports: {
          "2026": {
            "summary.txt": "ok",
          },
        },
        Archive: {},
        "notes.txt": "hello",
      },
      Pictures: {
        Vacation: {},
      },
      EmptyFolder: {},
      "readme.md": "root-readme",
    },
  });
}

function openRadixMenu(trigger: HTMLElement) {
  fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
  fireEvent.click(trigger);
}

describe("M4 第二批：地址栏编辑态与面包屑下拉", () => {
  it("点击面包屑空白区域切入编辑态并自动聚焦全选，按 Esc 或失焦退回面包屑", async () => {
    const adapter = createAddressAdapter();
    const { container } = render(
      <FileExplorer adapter={adapter} initialPath="/Documents/Reports" />
    );

    const addressNav = await within(container).findByRole("navigation", { name: "地址栏" });
    fireEvent.click(addressNav);

    const input = await within(container).findByRole<HTMLInputElement>("textbox", {
      name: "地址栏路径输入",
    });
    expect(input.value).toBe("/Documents/Reports");
    expect(document.activeElement).toBe(input);
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe("/Documents/Reports".length);

    // 按 Esc 取消编辑恢复面包屑
    fireEvent.keyDown(input, { key: "Escape" });
    expect(within(container).queryByRole("textbox", { name: "地址栏路径输入" })).toBeNull();
    expect(within(container).getByRole("navigation", { name: "地址栏" })).toBeTruthy();

    // 再次进入编辑态后失焦退回面包屑
    fireEvent.click(within(container).getByRole("navigation", { name: "地址栏" }));
    const inputAgain = await within(container).findByRole<HTMLInputElement>("textbox", {
      name: "地址栏路径输入",
    });
    fireEvent.blur(inputAgain);
    expect(within(container).queryByRole("textbox", { name: "地址栏路径输入" })).toBeNull();
    expect(within(container).getByRole("navigation", { name: "地址栏" })).toBeTruthy();
  });

  it("支持 Alt+D 与 Ctrl+L / Cmd+L 快捷键切入地址栏编辑态", async () => {
    const adapter = createAddressAdapter();
    const { container } = render(<FileExplorer adapter={adapter} initialPath="/Documents" />);

    await within(container).findByText("notes.txt");
    const content = container.querySelector<HTMLElement>('[data-slot="explorer-content"]');
    expect(content).toBeTruthy();
    if (!content) return;

    fireEvent.keyDown(content, { key: "d", altKey: true });

    const input1 = await within(container).findByRole<HTMLInputElement>("textbox", {
      name: "地址栏路径输入",
    });
    expect(input1.value).toBe("/Documents");
    fireEvent.keyDown(input1, { key: "Escape" });

    fireEvent.keyDown(content, { key: "l", ctrlKey: true });
    const input2 = await within(container).findByRole<HTMLInputElement>("textbox", {
      name: "地址栏路径输入",
    });
    expect(input2.value).toBe("/Documents");
    fireEvent.keyDown(input2, { key: "Escape" });

    fireEvent.keyDown(content, { key: "l", metaKey: true });
    expect(await within(container).findByRole("textbox", { name: "地址栏路径输入" })).toBeTruthy();
  });

  it("输入合法路径（含反斜杠）按 Enter 跳转并退回面包屑", async () => {
    const adapter = createAddressAdapter();
    const { container } = render(<FileExplorer adapter={adapter} initialPath="/" />);

    const addressNav = await within(container).findByRole("navigation", { name: "地址栏" });
    fireEvent.click(addressNav);

    const input = await within(container).findByRole<HTMLInputElement>("textbox", {
      name: "地址栏路径输入",
    });
    fireEvent.change(input, { target: { value: "\\Documents\\Reports\\" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(within(container).queryByRole("textbox", { name: "地址栏路径输入" })).toBeNull();
      const nav = within(container).getByRole("navigation", { name: "地址栏" });
      expect(within(nav).getByRole("button", { name: "Reports" })).toBeTruthy();
    });
  });

  it("输入不存在的路径或文件路径按 Enter 时保留输入与焦点，并弹出中文错误提示", async () => {
    const adapter = createAddressAdapter();
    const { container } = render(<FileExplorer adapter={adapter} initialPath="/Documents" />);

    await within(container).findByText("notes.txt");
    fireEvent.click(within(container).getByRole("navigation", { name: "地址栏" }));

    const input = await within(container).findByRole<HTMLInputElement>("textbox", {
      name: "地址栏路径输入",
    });

    // 1. 不存在的路径
    fireEvent.change(input, { target: { value: "/Documents/NotExist" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(within(container).getByText(/找不到路径“\/Documents\/NotExist”/)).toBeTruthy();
    });
    expect(input.value).toBe("/Documents/NotExist");
    expect(document.activeElement).toBe(input);
    // 当前目录内容保持不变
    expect(within(container).getByText("notes.txt")).toBeTruthy();

    // 2. 输入普通文件路径
    fireEvent.change(input, { target: { value: "/Documents/notes.txt" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(within(container).getByText(/不是文件夹/)).toBeTruthy();
    });
    expect(input.value).toBe("/Documents/notes.txt");
    expect(document.activeElement).toBe(input);
  });

  it("点击面包屑 > 箭头展示子文件夹，加粗当前所在分支，点击子项直接跳转", async () => {
    const adapter = createAddressAdapter();
    const { container } = render(
      <FileExplorer adapter={adapter} initialPath="/Documents/Reports" />
    );

    const nav = await within(container).findByRole("navigation", { name: "地址栏" });
    const chevronBtn = within(nav).getByRole("button", { name: "展开 Documents" });
    openRadixMenu(chevronBtn);

    const reportsItem = await screen.findByRole("menuitem", { name: "Reports" });
    const archiveItem = await screen.findByRole("menuitem", { name: "Archive" });

    // 当前路径所在分支加粗高亮，兄弟目录不加粗
    expect(reportsItem.className).toContain("we:font-semibold");
    expect(archiveItem.className).not.toContain("we:font-semibold");
    // 不展示普通文件 notes.txt
    expect(screen.queryByRole("menuitem", { name: "notes.txt" })).toBeNull();

    // 点击 Archive 跳转到 /Documents/Archive
    fireEvent.click(archiveItem);
    await waitFor(() => {
      const updatedNav = within(container).getByRole("navigation", { name: "地址栏" });
      expect(within(updatedNav).getByRole("button", { name: "Archive" })).toBeTruthy();
    });
  });

  it("无可见子文件夹时，面包屑 > 下拉菜单显示“此文件夹为空”", async () => {
    const adapter = new MemoryAdapter({
      seed: {
        Parent: {
          ".hidden": {},
          "only-file.txt": "file",
        },
      },
    });

    const { container } = render(<FileExplorer adapter={adapter} initialPath="/Parent/.hidden" />);

    const nav = await within(container).findByRole("navigation", { name: "地址栏" });
    const chevronBtn = within(nav).getByRole("button", { name: "展开 Parent" });
    openRadixMenu(chevronBtn);

    const emptyItem = await screen.findByRole("menuitem", { name: "此文件夹为空" });
    expect(emptyItem.getAttribute("aria-disabled")).toBe("true");
  });

  it("适配器未实现 stat 时，地址栏校验自动回退到 list 验证目标目录", async () => {
    const base = createAddressAdapter();
    const listOnlyAdapter = {
      list: base.list.bind(base),
    };

    const { container } = render(<FileExplorer adapter={listOnlyAdapter} initialPath="/" />);
    const addressNav = await within(container).findByRole("navigation", { name: "地址栏" });
    fireEvent.click(addressNav);

    const input = await within(container).findByRole<HTMLInputElement>("textbox", {
      name: "地址栏路径输入",
    });

    // 无效路径报错
    fireEvent.change(input, { target: { value: "/MissingDir" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => {
      expect(within(container).getByText(/找不到路径“\/MissingDir”/)).toBeTruthy();
    });
    expect(input.value).toBe("/MissingDir");

    // 有效路径跳转
    fireEvent.change(input, { target: { value: "/Pictures/Vacation" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => {
      const nav = within(container).getByRole("navigation", { name: "地址栏" });
      expect(within(nav).getByRole("button", { name: "Vacation" })).toBeTruthy();
    });
  });

  it("路径过长折叠进 ... 按钮时，点击 ... 弹出被隐藏的上级路径并可跳转", async () => {
    const origClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
    const origOffsetWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");

    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get(this: HTMLElement) {
        if (this.firstElementChild?.getAttribute("data-slot") === "breadcrumb-list") {
          return 150;
        }
        return origClientWidth?.get ? origClientWidth.get.call(this) : 0;
      },
    });
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
      configurable: true,
      get(this: HTMLElement) {
        if (this.parentElement?.dataset.weCrumbId !== undefined) return 80;
        if (this.dataset.slot === "breadcrumb-separator") return 24;
        return origOffsetWidth?.get ? origOffsetWidth.get.call(this) : 0;
      },
    });

    try {
      const adapter = createAddressAdapter();
      const { container } = render(
        <FileExplorer adapter={adapter} initialPath="/Documents/Reports/2026" />
      );

      const nav = await within(container).findByRole("navigation", { name: "地址栏" });
      const overflowBtn = await within(nav).findByRole("button", { name: "更多路径" });
      expect(within(nav).getByRole("button", { name: "2026" })).toBeTruthy();
      expect(within(nav).queryByRole("button", { name: "Reports" })).toBeNull();
      openRadixMenu(overflowBtn);

      const docsMenuItem = await screen.findByRole("menuitem", { name: "Documents" });
      fireEvent.click(docsMenuItem);

      await waitFor(() => {
        const updatedNav = within(container).getByRole("navigation", { name: "地址栏" });
        expect(within(updatedNav).getByRole("button", { name: "Documents" })).toBeTruthy();
        expect(within(updatedNav).queryByRole("button", { name: "2026" })).toBeNull();
      });
    } finally {
      if (origClientWidth) {
        Object.defineProperty(HTMLElement.prototype, "clientWidth", origClientWidth);
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, "clientWidth");
      }
      if (origOffsetWidth) {
        Object.defineProperty(HTMLElement.prototype, "offsetWidth", origOffsetWidth);
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, "offsetWidth");
      }
    }
  });
});
