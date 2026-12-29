import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LubanFileExplorer } from "../src";

afterEach(cleanup);

function createFixture() {
  return new MemoryAdapter({
    seed: {
      docs: {
        "inner.txt": "inner",
        "alpha.txt": "existing-in-docs",
      },
      "alpha.txt": "alpha",
      "beta.txt": "beta",
    },
  });
}

describe("LubanFileExplorer 核心交互与文件操作", () => {
  it("支持 F2 原地重命名（默认只选主干不含扩展名）、非法名/重名拦截与回车提交", async () => {
    const adapter = createFixture();
    const { container } = render(<LubanFileExplorer adapter={adapter} defaultViewMode="details" />);

    await waitFor(() => {
      expect(screen.getByText("alpha.txt")).toBeTruthy();
    });

    const content = container.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    fireEvent.click(container.querySelector('[data-path="/alpha.txt"]') as HTMLElement);
    fireEvent.keyDown(content, { key: "F2" });

    const input = (await waitFor(() => {
      const el = container.querySelector('input[aria-label="重命名"]');
      expect(el).not.toBeNull();
      return el;
    })) as HTMLInputElement;
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe("alpha".length);

    // 非法名称提示
    fireEvent.change(input, { target: { value: "bad:name.txt" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(await screen.findByRole("alert")).toBeTruthy();

    // 重名提示
    fireEvent.change(input, { target: { value: "beta.txt" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("同名");
    });

    // 合法重命名提交
    fireEvent.change(input, { target: { value: "renamed.txt" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => {
      expect(screen.getByText("renamed.txt")).toBeTruthy();
      expect(screen.queryByText("alpha.txt")).toBeNull();
    });
  });

  it("支持 Delete 删除确认弹窗、Ctrl+C/V 冲突保留两者与 Ctrl+X 剪切半透明", async () => {
    const adapter = createFixture();
    const { container } = render(<LubanFileExplorer adapter={adapter} defaultViewMode="details" />);

    await waitFor(() => {
      expect(screen.getByText("alpha.txt")).toBeTruthy();
    });

    const content = container.querySelector('[data-slot="explorer-content"]') as HTMLElement;

    // 选中 alpha.txt 后 Ctrl+C，进入存在同名 alpha.txt 的 /docs 目录后 Ctrl+V 触发冲突弹窗
    fireEvent.click(container.querySelector('[data-path="/alpha.txt"]') as HTMLElement);
    fireEvent.keyDown(content, { key: "c", ctrlKey: true });
    fireEvent.doubleClick(container.querySelector('[data-path="/docs"]') as HTMLElement);
    await waitFor(() => {
      expect(screen.getByText("inner.txt")).toBeTruthy();
    });
    fireEvent.keyDown(content, { key: "v", ctrlKey: true });

    const keepBothBtn = await screen.findByRole("button", { name: /保留两者/ });
    fireEvent.click(keepBothBtn);

    await waitFor(() => {
      expect(container.querySelectorAll('[data-path^="/docs/alpha"]').length).toBe(2);
    });

    // 返回根目录并剪切 beta.txt，校验半透明状态与 Delete 删除确认弹窗
    fireEvent.click(screen.getByRole("button", { name: "全部文件" }));
    await waitFor(() => {
      expect(screen.getByText("beta.txt")).toBeTruthy();
    });
    const betaRow = container.querySelector('[data-path="/beta.txt"]') as HTMLElement;
    fireEvent.click(betaRow);
    fireEvent.keyDown(content, { key: "x", ctrlKey: true });
    await waitFor(() => {
      expect(betaRow.getAttribute("data-cut")).toBe("true");
    });

    fireEvent.keyDown(content, { key: "Delete" });
    const confirmDelete = await screen.findByRole("button", { name: "删除" });
    fireEvent.click(confirmDelete);

    await waitFor(() => {
      expect(container.querySelector('[data-path="/beta.txt"]')).toBeNull();
    });
  });

  it("Enter 打开普通文件触发 onOpenFile，条目与空白右键弹出对应菜单", async () => {
    const adapter = createFixture();
    const onOpenFile = vi.fn();
    const { container } = render(
      <LubanFileExplorer adapter={adapter} defaultViewMode="details" onOpenFile={onOpenFile} />
    );

    await waitFor(() => {
      expect(screen.getByText("alpha.txt")).toBeTruthy();
    });

    const content = container.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    const alphaRow = container.querySelector('[data-path="/alpha.txt"]') as HTMLElement;

    fireEvent.click(alphaRow);
    fireEvent.keyDown(content, { key: "Enter" });
    expect(onOpenFile).toHaveBeenCalledWith(expect.objectContaining({ path: "/alpha.txt" }));

    // 右键条目弹出条目菜单
    fireEvent.contextMenu(alphaRow);
    expect(await screen.findByRole("menuitem", { name: /重命名/ })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: /复制文件地址/ })).toBeTruthy();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });

    // 右键空白处弹出空白菜单
    const viewport = container.querySelector('[data-slot="details-view"]') as HTMLElement;
    fireEvent.contextMenu(viewport);
    expect(await screen.findByRole("menuitem", { name: /刷新/ })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: /布局/ })).toBeTruthy();
  });

  it("同页双实例的选中项与快捷键互不干扰", async () => {
    const leftAdapter = createFixture();
    const rightAdapter = createFixture();
    const { container } = render(
      <div>
        <div data-testid="instance-a">
          <LubanFileExplorer adapter={leftAdapter} defaultViewMode="details" />
        </div>
        <div data-testid="instance-b">
          <LubanFileExplorer adapter={rightAdapter} defaultViewMode="details" />
        </div>
      </div>
    );

    const instA = container.querySelector('[data-testid="instance-a"]') as HTMLElement;
    const instB = container.querySelector('[data-testid="instance-b"]') as HTMLElement;

    await waitFor(() => {
      expect(within(instA).getByText("alpha.txt")).toBeTruthy();
      expect(within(instB).getByText("alpha.txt")).toBeTruthy();
    });

    // 在实例 A 中按 Ctrl+A 全选，实例 B 保持未选中
    const contentA = instA.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    fireEvent.click(instA.querySelector('[data-path="/alpha.txt"]') as HTMLElement);
    fireEvent.keyDown(contentA, { key: "a", ctrlKey: true });

    // 同页双实例的选中项与快捷键互不干扰
    expect(instA.querySelectorAll('[data-selected="true"]').length).toBe(3);
    expect(instB.querySelectorAll('[data-selected="true"]').length).toBe(0);
  });

  it("右键“打开”经由 core 透传触发 onOpenFile，“复制文件地址”在有/无剪贴板 API 时给出对应提示", async () => {
    const adapter = createFixture();
    const onOpenFile = vi.fn();
    const { container } = render(
      <LubanFileExplorer adapter={adapter} defaultViewMode="details" onOpenFile={onOpenFile} />
    );

    await waitFor(() => {
      expect(screen.getByText("alpha.txt")).toBeTruthy();
    });

    const alphaRow = container.querySelector('[data-path="/alpha.txt"]') as HTMLElement;
    fireEvent.contextMenu(alphaRow);
    fireEvent.click(await screen.findByRole("menuitem", { name: "打开" }));
    expect(onOpenFile).toHaveBeenCalledTimes(1);
    expect(onOpenFile).toHaveBeenCalledWith(expect.objectContaining({ path: "/alpha.txt" }));

    const originalClipboard = navigator.clipboard;
    const writeText = vi.fn().mockResolvedValue(undefined);
    try {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText },
      });
      fireEvent.contextMenu(alphaRow);
      fireEvent.click(await screen.findByRole("menuitem", { name: "复制文件地址" }));
      await waitFor(() => {
        expect(writeText).toHaveBeenCalledWith("/alpha.txt");
        expect(screen.getByText("已复制文件地址")).toBeTruthy();
      });

      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: undefined,
      });
      fireEvent.contextMenu(alphaRow);
      fireEvent.click(await screen.findByRole("menuitem", { name: "复制文件地址" }));
      await waitFor(() => {
        expect(screen.getByText("复制文件地址失败：当前浏览器不允许访问系统剪贴板")).toBeTruthy();
      });
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard,
      });
    }
  });
});
