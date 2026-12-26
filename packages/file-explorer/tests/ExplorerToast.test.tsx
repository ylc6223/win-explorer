// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useExplorerOperations } from "../src/context/ExplorerOperationsContext";
import { useExplorerNotify } from "../src/context/ExplorerToastContext";
import { FileExplorer } from "../src/index";

const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");

afterEach(() => {
  cleanup();
  if (originalClipboard) Object.defineProperty(navigator, "clipboard", originalClipboard);
  else Reflect.deleteProperty(navigator, "clipboard");
});

function setClipboard(value: unknown) {
  Object.defineProperty(navigator, "clipboard", { value, configurable: true });
}

function createAdapter() {
  return new MemoryAdapter({ seed: { "report.docx": "body" } });
}

async function copyPathOfReport() {
  const row = (await screen.findByText("report.docx")).closest("tr") as HTMLElement;
  fireEvent.click(row);
  fireEvent.contextMenu(row);
  fireEvent.click(await screen.findByText("复制文件地址"));
}

describe("复制文件地址", () => {
  it("浏览器没有剪贴板 API 时提示失败，而不是提示已复制", async () => {
    setClipboard(undefined);
    render(<FileExplorer adapter={createAdapter()} />);
    await copyPathOfReport();
    expect((await screen.findByRole("alert")).textContent).toContain("复制文件地址失败");
    expect(screen.queryByText("已复制文件地址")).toBeNull();
  });

  it("写入剪贴板被拒绝时提示失败", async () => {
    setClipboard({ writeText: vi.fn().mockRejectedValue(new Error("denied")) });
    render(<FileExplorer adapter={createAdapter()} />);
    await copyPathOfReport();
    expect((await screen.findByRole("alert")).textContent).toContain("复制文件地址失败");
  });

  it("写入成功后才提示已复制", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });
    render(<FileExplorer adapter={createAdapter()} />);
    await copyPathOfReport();
    expect((await screen.findByRole("status")).textContent).toContain("已复制文件地址");
    expect(writeText).toHaveBeenCalledWith("/report.docx");
  });
});

describe("轻提示与操作上下文分离", () => {
  it("弹出和关闭提示时，使用操作上下文的组件不会重新渲染", async () => {
    let renders = 0;
    let notify: ReturnType<typeof useExplorerNotify> | null = null;
    function Probe() {
      useExplorerOperations();
      renders++;
      return null;
    }
    function NotifyGrabber() {
      notify = useExplorerNotify();
      return null;
    }
    render(
      <FileExplorer adapter={createAdapter()}>
        <Probe />
        <NotifyGrabber />
      </FileExplorer>
    );
    await waitFor(() => expect(notify).not.toBeNull());
    const before = renders;

    act(() => {
      notify?.("info", "第一条");
      notify?.("error", "第二条");
    });
    expect(await screen.findByText("第二条")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: /关闭/ })[0] as HTMLElement);
    await waitFor(() => expect(screen.queryByText("第一条")).toBeNull());

    expect(renders).toBe(before);
  });
});
