// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, describe, expect, it } from "vitest";
import { FileExplorer } from "../src/index";

afterEach(() => {
  cleanup();
});

async function startRename(name: string) {
  render(
    <FileExplorer adapter={new MemoryAdapter({ seed: { "report.docx": "", "notes.txt": "" } })} />
  );
  const row = (await screen.findByText(name)).closest("tr") as HTMLElement;
  const content = document.querySelector('[data-slot="explorer-content"]') as HTMLElement;
  fireEvent.click(row);
  fireEvent.keyDown(content, { key: "F2" });
  return (await screen.findByRole("textbox", { name: "重命名" })) as HTMLInputElement;
}

function submit(input: HTMLInputElement, value: string) {
  fireEvent.change(input, { target: { value } });
  fireEvent.keyDown(input, { key: "Enter" });
}

describe("改名规则统一由 core 判定", () => {
  it.each([
    ["notes.txt", "此位置已存在同名项目"],
    ["CON", "此名称是系统保留名称，请换一个"],
    ["bad.", "名称不能以句点结尾"],
    ["   ", "名称不能为空"],
  ])("输入“%s”时提示“%s”并保持编辑态", async (value, message) => {
    const input = await startRename("report.docx");
    submit(input, value);
    expect((await screen.findByRole("alert")).textContent).toBe(message);
    expect(screen.getByRole("textbox", { name: "重命名" })).toBeTruthy();
  });

  it("首尾空格自动去掉后提交", async () => {
    const input = await startRename("report.docx");
    submit(input, "  summary.docx  ");
    expect(await screen.findByText("summary.docx")).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "重命名" })).toBeNull();
  });
});
