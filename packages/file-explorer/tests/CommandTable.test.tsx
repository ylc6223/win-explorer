// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, describe, expect, it } from "vitest";
import { FileExplorer, type FileExplorerProps } from "../src/index";

afterEach(() => {
  cleanup();
});

function setup(props: Partial<FileExplorerProps> = {}) {
  const adapter = new MemoryAdapter({
    seed: { docs: {}, "a.txt": "a", "b.txt": "b", "c.txt": "c" },
  });
  render(<FileExplorer adapter={adapter} {...props} />);
  const content = document.querySelector('[data-slot="explorer-content"]') as HTMLElement;
  const commandBar = document.querySelector('[data-slot="command-bar"]') as HTMLElement;
  const row = async (name: string) =>
    (await within(content).findByText(name)).closest("tr") as HTMLElement;
  const selectedNames = () =>
    [...content.querySelectorAll<HTMLElement>('tr[aria-selected="true"]')].map(
      (el) => el.dataset.path
    );
  return { adapter, content, commandBar, row, selectedNames };
}

async function openContextMenu(target: HTMLElement) {
  fireEvent.contextMenu(target);
  return screen.findByRole("menu");
}

describe("三个入口共用一张命令表", () => {
  it("快捷键和命令栏新建的文件夹都叫“新建文件夹”，重名时自动编号", async () => {
    const t = setup();
    await t.row("a.txt");

    fireEvent.keyDown(t.content, { key: "N", ctrlKey: true, shiftKey: true });
    const first = (await screen.findByRole("textbox", { name: "重命名" })) as HTMLInputElement;
    expect(first.value).toBe("新建文件夹");
    fireEvent.keyDown(first, { key: "Escape" });

    fireEvent.pointerDown(within(t.commandBar).getByTitle("新建"), { button: 0, ctrlKey: false });
    fireEvent.click(await screen.findByRole("menuitem", { name: "文件夹" }));
    const second = (await screen.findByRole("textbox", { name: "重命名" })) as HTMLInputElement;
    expect(second.value).toBe("新建文件夹 (1)");
    fireEvent.keyDown(second, { key: "Escape" });

    expect(await t.adapter.stat("/新建文件夹")).toBeTruthy();
    expect(screen.queryByText(/untitled/)).toBeNull();
  });

  it("剪切从命令栏、右键菜单、快捷键触发的结果一致", async () => {
    const t = setup();
    const a = await t.row("a.txt");
    const b = await t.row("b.txt");
    const c = await t.row("c.txt");

    fireEvent.click(a);
    fireEvent.click(within(t.commandBar).getByRole("button", { name: "剪切" }));
    expect(a.getAttribute("data-cut")).toBe("true");

    fireEvent.click(b);
    const menu = await openContextMenu(b);
    fireEvent.click(within(menu).getByRole("menuitem", { name: "剪切" }));
    await waitFor(() => expect(b.getAttribute("data-cut")).toBe("true"));
    expect(a.getAttribute("data-cut")).not.toBe("true");

    fireEvent.click(c);
    fireEvent.keyDown(t.content, { key: "x", ctrlKey: true });
    expect(c.getAttribute("data-cut")).toBe("true");
    expect(b.getAttribute("data-cut")).not.toBe("true");
  });

  it("剪贴板为空时，命令栏和右键菜单的“粘贴”同时禁用", async () => {
    const t = setup();
    const a = await t.row("a.txt");
    fireEvent.click(a);
    expect(
      within(t.commandBar).getByRole<HTMLButtonElement>("button", { name: "粘贴" }).disabled
    ).toBe(true);
    const menu = await openContextMenu(t.content.querySelector("table") ?? t.content);
    const paste = within(menu).getByRole("menuitem", { name: "粘贴" });
    expect(paste.getAttribute("aria-disabled") ?? paste.getAttribute("data-disabled")).toBeTruthy();
  });

  it("粘贴冲突弹窗只列出真正需要处理的同名项", async () => {
    const adapter = new MemoryAdapter({
      seed: { docs: { "a.txt": "old" }, "a.txt": "new", "b.txt": "b" },
    });
    render(<FileExplorer adapter={adapter} />);
    const content = document.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    const rowOf = async (name: string) =>
      (await within(content).findByText(name)).closest("tr") as HTMLElement;

    fireEvent.click(await rowOf("a.txt"));
    fireEvent.click(await rowOf("b.txt"), { ctrlKey: true });
    fireEvent.keyDown(content, { key: "c", ctrlKey: true });
    fireEvent.doubleClick(await rowOf("docs"));
    await waitFor(() => expect(within(content).queryByText("b.txt")).toBeNull());

    fireEvent.keyDown(content, { key: "v", ctrlKey: true });
    expect(await screen.findByText(/已存在名为“a.txt”的项目/)).toBeTruthy();
    fireEvent.click(screen.getByText("跳过这些文件"));
    expect(await within(content).findByText("b.txt")).toBeTruthy();
    expect(await (await adapter.readFile("/docs/a.txt")).text()).toBe("old");
  });
});

describe("selectionMode 从 Props 传入", () => {
  it("单选模式下 Ctrl / Shift 加选和全选都只保留一项", async () => {
    const t = setup({ selectionMode: "single" });
    const a = await t.row("a.txt");
    const c = await t.row("c.txt");

    fireEvent.click(a);
    fireEvent.click(c, { ctrlKey: true });
    expect(t.selectedNames()).toEqual(["/c.txt"]);

    fireEvent.click(a, { shiftKey: true });
    expect(t.selectedNames()).toEqual(["/a.txt"]);

    fireEvent.keyDown(t.content, { key: "a", ctrlKey: true });
    expect(t.selectedNames()).toEqual(["/a.txt"]);
  });
});
