// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  WinDialog,
  WinDialogBody,
  WinDialogContent,
  WinDialogTitle,
} from "../../../src/components/win11/WinDialog";
import {
  WinDropdownMenu,
  WinDropdownMenuContent,
  WinDropdownMenuItem,
  WinDropdownMenuTrigger,
} from "../../../src/components/win11/WinDropdownMenu";
import { WinPortalProvider } from "../../../src/components/win11/WinPortalContext";
import { WinToastViewport } from "../../../src/components/win11/WinToast";

afterEach(() => {
  cleanup();
});

describe("Win11 浮层组件与 Portal 隔离", () => {
  it("WinDialog 通过 WinPortalProvider 挂载到指定的 .we-root 容器内", () => {
    function Demo() {
      const [root, setRoot] = useState<HTMLDivElement | null>(null);
      return (
        <div ref={setRoot} data-testid="we-root" className="we-root" data-theme="win11-dark">
          <WinPortalProvider container={root}>
            <WinDialog open>
              <WinDialogContent>
                <WinDialogBody>
                  <WinDialogTitle>删除确认</WinDialogTitle>
                </WinDialogBody>
              </WinDialogContent>
            </WinDialog>
          </WinPortalProvider>
        </div>
      );
    }

    render(<Demo />);
    const root = screen.getByTestId("we-root");
    const dialog = screen.getByRole("dialog");
    expect(root.contains(dialog)).toBe(true);
    expect(screen.getByText("删除确认")).toBeTruthy();
  });

  it("WinDropdownMenu 支持打开后触发点击与禁用项拦截", () => {
    const onCreateFolder = vi.fn();
    const onCreateFile = vi.fn();

    render(
      <WinDropdownMenu open>
        <WinDropdownMenuTrigger asChild>
          <button type="button">新建</button>
        </WinDropdownMenuTrigger>
        <WinDropdownMenuContent>
          <WinDropdownMenuItem onSelect={onCreateFolder} shortcut="Ctrl+Shift+N">
            文件夹
          </WinDropdownMenuItem>
          <WinDropdownMenuItem disabled onSelect={onCreateFile}>
            文本文档
          </WinDropdownMenuItem>
        </WinDropdownMenuContent>
      </WinDropdownMenu>
    );

    fireEvent.click(screen.getByText("文件夹"));
    expect(onCreateFolder).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText("文本文档"));
    expect(onCreateFile).not.toHaveBeenCalled();
  });

  it("WinToastViewport 渲染不同级别提示并支持关闭", () => {
    const onDismiss = vi.fn();
    render(
      <WinToastViewport
        items={[
          { id: "1", tone: "success", message: "已删除 2 个项目" },
          { id: "2", tone: "error", message: "没有权限删除此文件" },
        ]}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByRole("status").textContent).toContain("已删除 2 个项目");
    expect(screen.getByRole("alert").textContent).toContain("没有权限删除此文件");

    const closeButtons = screen.getAllByRole("button", { name: "关闭提示" });
    fireEvent.click(closeButtons[0] as HTMLButtonElement);
    expect(onDismiss).toHaveBeenCalledWith("1");
  });
});
