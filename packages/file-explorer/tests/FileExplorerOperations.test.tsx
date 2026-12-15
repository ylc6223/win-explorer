import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
// @vitest-environment jsdom
import { readOnlyAdapter } from "@win-explorer/core";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, describe, expect, it } from "vitest";
import { FileExplorer } from "../src/index";

afterEach(() => {
  cleanup();
});

function createTestAdapter() {
  return new MemoryAdapter({
    seed: {
      docs: {
        "notes.txt": "old-doc",
      },
      "notes.txt": "new-root",
      "report.docx": "report-body",
    },
  });
}

describe("FileExplorer M3 操作闭环", () => {
  it("支持 F2 原地重命名（默认仅选中主干）、非法名称拦截与回车提交", async () => {
    render(<FileExplorer adapter={createTestAdapter()} />);
    const row = (await screen.findByText("report.docx")).closest("tr") as HTMLElement;
    const content = document.querySelector('[data-slot="explorer-content"]') as HTMLElement;

    fireEvent.click(row);
    fireEvent.keyDown(content, { key: "F2" });

    const input = (await screen.findByRole("textbox", { name: "重命名" })) as HTMLInputElement;
    expect(input.value).toBe("report.docx");
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe("report".length);

    // 输入非法字符并回车，应提示错误且保持编辑态
    fireEvent.change(input, { target: { value: "bad:name.docx" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect((await screen.findByRole("alert")).textContent).toContain("名称不能包含下列任何字符");
    expect(screen.getByRole("textbox", { name: "重命名" })).toBeTruthy();

    // 改为合法名称并回车提交
    fireEvent.change(input, { target: { value: "summary.docx" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(await screen.findByText("summary.docx")).toBeTruthy();
    expect(screen.queryByText("report.docx")).toBeNull();
  });

  it("支持删除确认弹窗与容器内轻提示", async () => {
    render(<FileExplorer adapter={createTestAdapter()} />);
    const row = (await screen.findByText("report.docx")).closest("tr") as HTMLElement;
    const content = document.querySelector('[data-slot="explorer-content"]') as HTMLElement;

    fireEvent.click(row);
    fireEvent.keyDown(content, { key: "Delete" });

    expect(await screen.findByText("删除文件")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "取消" }));
    await waitFor(() => {
      expect(screen.queryByText("删除文件")).toBeNull();
    });
    expect(document.activeElement).toBe(content);
    expect(screen.getByText("report.docx")).toBeTruthy();

    // 再次按 Delete 并确认删除
    fireEvent.keyDown(content, { key: "Delete" });
    await screen.findByText("删除文件");
    const dialog = screen.getByRole("dialog");
    const confirmBtn = dialog.querySelector("button") as HTMLButtonElement;
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(screen.queryByText("report.docx")).toBeNull();
    });
    expect(await screen.findByRole("status")).toBeTruthy();
  });

  it("支持剪切半透明反馈与跨目录粘贴同名冲突处理（替换）", async () => {
    const adapter = createTestAdapter();
    render(<FileExplorer adapter={adapter} />);
    const content = document.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    const notesRow = (await within(content).findByText("notes.txt")).closest("tr") as HTMLElement;
    const docsRow = (await within(content).findByText("docs")).closest("tr") as HTMLElement;

    fireEvent.click(notesRow);
    fireEvent.keyDown(content, { key: "x", ctrlKey: true });

    expect(notesRow.getAttribute("data-cut")).toBe("true");

    // 双击进入 docs 目录并粘贴，触发同名冲突弹窗
    fireEvent.doubleClick(docsRow);
    await screen.findByText("notes.txt");

    fireEvent.keyDown(content, { key: "v", ctrlKey: true });
    expect(await screen.findByText("替换或跳过文件")).toBeTruthy();

    fireEvent.click(screen.getByText("替换目标中的文件"));
    await waitFor(async () => {
      const contentText = await (await adapter.readFile("/docs/notes.txt")).text();
      expect(contentText).toBe("new-root");
    });
  });

  it("只读适配器下新建、剪切、粘贴、重命名、删除按钮全部禁用", async () => {
    render(<FileExplorer adapter={readOnlyAdapter(createTestAdapter())} />);
    const row = (await screen.findByText("report.docx")).closest("tr") as HTMLElement;
    fireEvent.click(row);

    expect((screen.getByTitle("新建") as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "剪切" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "粘贴" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "重命名" }) as HTMLButtonElement).disabled).toBe(
      true
    );
    expect((screen.getByRole("button", { name: "删除" }) as HTMLButtonElement).disabled).toBe(true);
    // 复制本身是读操作，仍可用
    expect((screen.getByRole("button", { name: "复制" }) as HTMLButtonElement).disabled).toBe(
      false
    );
  });

  it("重命名时中文输入法合成期间按回车不提前提交，合成结束后回车才提交", async () => {
    render(<FileExplorer adapter={createTestAdapter()} />);
    const row = (await screen.findByText("report.docx")).closest("tr") as HTMLElement;
    const content = document.querySelector('[data-slot="explorer-content"]') as HTMLElement;

    fireEvent.click(row);
    fireEvent.keyDown(content, { key: "F2" });
    const input = (await screen.findByRole("textbox", { name: "重命名" })) as HTMLInputElement;

    // 模拟中文拼音合成中按回车上屏，不应提交改名
    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: "baogao" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByRole("textbox", { name: "重命名" })).toBeTruthy();

    // 结束合成并输入最终中文名称后按回车，应正常提交
    fireEvent.compositionEnd(input);
    fireEvent.change(input, { target: { value: "报告.docx" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(await screen.findByText("报告.docx")).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "重命名" })).toBeNull();
  });

  it("重命名输入框内点击右键放行原生菜单，不弹出文件右键菜单", async () => {
    render(<FileExplorer adapter={createTestAdapter()} />);
    const row = (await screen.findByText("report.docx")).closest("tr") as HTMLElement;
    const content = document.querySelector('[data-slot="explorer-content"]') as HTMLElement;

    fireEvent.click(row);
    fireEvent.keyDown(content, { key: "F2" });
    const input = (await screen.findByRole("textbox", { name: "重命名" })) as HTMLInputElement;

    const notPrevented = fireEvent.contextMenu(input);
    expect(notPrevented).toBe(true);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("重命名完成后键盘焦点同步到新条目，按方向键不会跳回旧位置", async () => {
    render(<FileExplorer adapter={createTestAdapter()} />);
    const notesRow = (await screen.findByText("notes.txt")).closest("tr") as HTMLElement;
    const content = document.querySelector('[data-slot="explorer-content"]') as HTMLElement;

    // 选中第 2 项 notes.txt（列表顺序：docs, notes.txt, report.docx）
    fireEvent.click(notesRow);
    fireEvent.keyDown(content, { key: "F2" });
    const input = (await screen.findByRole("textbox", { name: "重命名" })) as HTMLInputElement;

    // 改名为 zzz.txt，此时它在列表末尾（顺序：docs, report.docx, zzz.txt）
    fireEvent.change(input, { target: { value: "zzz.txt" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await screen.findByText("zzz.txt");

    // 按向上键应移动到紧邻的 report.docx，而不是从旧焦点位置跳走
    fireEvent.keyDown(content, { key: "ArrowUp" });
    const reportRow = screen.getByText("report.docx").closest("tr") as HTMLElement;
    expect(reportRow.getAttribute("aria-selected")).toBe("true");
  });
});
