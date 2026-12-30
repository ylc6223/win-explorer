import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { FileItem } from "@win-explorer/core";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type LubanExplorerAdapter, LubanFileExplorer } from "../src";

afterEach(cleanup);

function createNavigationFixture() {
  const adapter = new MemoryAdapter({
    seed: {
      sub: {
        "child.txt": "child",
      },
      "root.txt": "root",
    },
  });

  const listFilesByTag = vi.fn(
    async (): Promise<FileItem[]> => [
      { path: "/sub/child.txt", name: "child.txt", kind: "file", size: 5, modifiedAt: 1000 },
    ]
  );
  const listTags = vi.fn(async () => [
    { id: "urgent", name: "紧急", color: "var(--luban-tag-urgent)", count: 1 },
  ]);
  const listDrives = vi.fn(async () => [
    {
      id: "public",
      label: "public",
      rootPath: "/",
      usedBytes: 10,
      totalBytes: 100,
    },
  ]);

  const lubanAdapter: LubanExplorerAdapter = {
    drives: { list: listDrives },
    tags: {
      list: listTags,
      listFilesByTag,
    },
  };

  return { adapter, lubanAdapter, listFilesByTag, listTags, listDrives };
}

describe("P1-1 命令表收口：导航与刷新统一经命令表执行", () => {
  it("标签模式下按 F5、点导航栏刷新、点操作菜单刷新都会重新请求标签结果", async () => {
    const { adapter, lubanAdapter, listFilesByTag } = createNavigationFixture();
    const { container } = render(
      <LubanFileExplorer adapter={adapter} lubanAdapter={lubanAdapter} defaultViewMode="details" />
    );

    await waitFor(() => {
      expect(screen.getByText("root.txt")).toBeTruthy();
    });

    fireEvent.click(await screen.findByRole("button", { name: /紧急/ }));
    await waitFor(() => {
      expect(listFilesByTag).toHaveBeenCalledTimes(1);
      expect(screen.getByText("child.txt")).toBeTruthy();
    });

    // 1. 按 F5 刷新
    const content = container.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    fireEvent.keyDown(content, { key: "F5" });
    await waitFor(() => {
      expect(listFilesByTag).toHaveBeenCalledTimes(2);
    });

    // 2. 点击导航栏刷新按钮
    fireEvent.click(screen.getByRole("button", { name: "刷新" }));
    await waitFor(() => {
      expect(listFilesByTag).toHaveBeenCalledTimes(3);
    });

    // 3. 点击命令栏“操作 -> 刷新”菜单项
    const actionsBtn = screen.getByRole("button", { name: "操作" });
    fireEvent.pointerDown(actionsBtn, { button: 0, ctrlKey: false });
    fireEvent.click(await screen.findByRole("menuitem", { name: "刷新" }));
    await waitFor(() => {
      expect(listFilesByTag).toHaveBeenCalledTimes(4);
    });
  });

  it("标签模式下点击导航栏后退和上一级会退出标签模式并正常切换目录", async () => {
    const { adapter, lubanAdapter } = createNavigationFixture();
    const { container } = render(
      <LubanFileExplorer adapter={adapter} lubanAdapter={lubanAdapter} defaultViewMode="details" />
    );

    await waitFor(() => {
      expect(screen.getByText("sub")).toBeTruthy();
    });

    // 进入 /sub
    fireEvent.doubleClick(container.querySelector('[data-path="/sub"]') as HTMLElement);
    await waitFor(() => {
      expect(screen.getByText("child.txt")).toBeTruthy();
    });

    // 打开标签模式
    fireEvent.click(await screen.findByRole("button", { name: /紧急/ }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /紧急/ }).getAttribute("aria-pressed")).toBe(
        "true"
      );
    });

    // 点“后退”：应退出标签模式并回到 /
    fireEvent.click(screen.getByRole("button", { name: "后退" }));
    await waitFor(() => {
      expect(screen.getByText("root.txt")).toBeTruthy();
      expect(screen.getByRole("button", { name: /紧急/ }).getAttribute("aria-pressed")).toBe(
        "false"
      );
    });

    // 点“前进”回到 /sub，再开标签模式，点“上一级”退出标签模式并回到 /
    fireEvent.click(screen.getByRole("button", { name: "前进" }));
    await waitFor(() => {
      expect(screen.getByText("child.txt")).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: /紧急/ }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /紧急/ }).getAttribute("aria-pressed")).toBe(
        "true"
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "上一级" }));
    await waitFor(() => {
      expect(screen.getByText("root.txt")).toBeTruthy();
      expect(screen.getByRole("button", { name: /紧急/ }).getAttribute("aria-pressed")).toBe(
        "false"
      );
    });
  });
});
