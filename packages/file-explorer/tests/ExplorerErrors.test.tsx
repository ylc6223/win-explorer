// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { type FileSystemAdapter, FinderError } from "@win-explorer/core";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, describe, expect, it, vi } from "vitest";
import { describeError } from "../src/errors/messages";
import { type ExplorerErrorInfo, FileExplorer } from "../src/index";

afterEach(() => {
  cleanup();
});

function lockedDeleteAdapter(): FileSystemAdapter {
  const base = new MemoryAdapter({ seed: { "locked.txt": "x", "free.txt": "y" } });
  return {
    list: base.list.bind(base),
    stat: base.stat.bind(base),
    delete: async (path) => {
      if (path === "/locked.txt") throw new FinderError("permission", "EACCES: permission denied");
      return base.delete(path);
    },
  };
}

async function deleteRow(name: string) {
  const row = (await screen.findByText(name)).closest("tr") as HTMLElement;
  const content = document.querySelector('[data-slot="explorer-content"]') as HTMLElement;
  fireEvent.click(row);
  fireEvent.keyDown(content, { key: "Delete" });
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(dialog.querySelector("button") as HTMLButtonElement);
}

describe("文案映射表", () => {
  it("错误码 + 操作生成完整中文提示，不带适配器的英文 message", () => {
    const error = new FinderError("permission", "EACCES: permission denied");
    expect(describeError(error, "delete")).toBe("删除失败：你没有删除该项目的权限");
    expect(describeError(error, "copy")).toBe("复制失败：你没有执行此操作的权限");
    expect(describeError(new Error("boom"), "search")).toBe("搜索失败：请稍后重试");
  });
});

describe("统一错误出口", () => {
  it("删除失败时只弹一条完整中文提示", async () => {
    render(<FileExplorer adapter={lockedDeleteAdapter()} />);
    await deleteRow("locked.txt");
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("删除失败：你没有删除该项目的权限");
    expect(document.body.textContent).not.toContain("EACCES");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });

  it("宿主 onError 收到错误码与操作信息，返回 false 时不显示内置提示", async () => {
    const onError = vi.fn((_error: FinderError, _info: ExplorerErrorInfo) => false);
    render(<FileExplorer adapter={lockedDeleteAdapter()} onError={onError} />);
    await deleteRow("locked.txt");
    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
    const [error, info] = onError.mock.calls[0] as [FinderError, ExplorerErrorInfo];
    expect(error.code).toBe("permission");
    expect(info).toEqual({
      operation: "delete",
      locationId: "default",
      paths: ["/locked.txt"],
      message: "删除失败：你没有删除该项目的权限",
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("宿主 onError 不返回 false 时照常显示内置提示", async () => {
    const onError = vi.fn();
    render(<FileExplorer adapter={lockedDeleteAdapter()} onError={onError} />);
    await deleteRow("locked.txt");
    expect((await screen.findByRole("alert")).textContent).toContain("删除失败");
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("搜索失败经过同一个出口，宿主能收到 search 操作", async () => {
    const base = new MemoryAdapter({ seed: { "a.txt": "" } });
    const onError = vi.fn();
    const adapter: FileSystemAdapter = {
      list: base.list.bind(base),
      search: async () => {
        throw new Error("search backend down");
      },
    };
    const { container } = render(<FileExplorer adapter={adapter} onError={onError} />);
    await within(container).findByText("a.txt");
    fireEvent.change(within(container).getByRole("textbox", { name: "搜索" }), {
      target: { value: "zzz" },
    });
    expect(await within(container).findByText("搜索失败：请稍后重试")).toBeTruthy();
    expect(onError.mock.calls[0]?.[1]).toMatchObject({ operation: "search", paths: ["/"] });
  });

  it("目录加载失败显示在内容区，同时通知宿主但不弹提示", async () => {
    const onError = vi.fn();
    const adapter: FileSystemAdapter = {
      list: async () => {
        throw new FinderError("permission", "403 Forbidden");
      },
    };
    const { container } = render(<FileExplorer adapter={adapter} onError={onError} />);
    await waitFor(() =>
      expect(within(container).getByRole("alert").textContent).toBe(
        "无法打开此文件夹：你没有访问此文件夹的权限"
      )
    );
    expect(within(container).getByRole("button", { name: "重试" })).toBeTruthy();
    expect(within(container).getAllByRole("alert")).toHaveLength(1);
    expect(onError.mock.calls[0]?.[1]).toMatchObject({ operation: "list", paths: ["/"] });
  });
});

describe("错误边界", () => {
  it("组件内部渲染出错时只在组件区域显示兜底界面，并通知宿主", async () => {
    const onError = vi.fn();
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    let shouldThrow = true;
    function Broken() {
      if (shouldThrow) throw new Error("render crash");
      return <p>恢复正常</p>;
    }
    render(
      <div>
        <p>宿主页面其他内容</p>
        <FileExplorer adapter={new MemoryAdapter({ seed: {} })} onError={onError}>
          <Broken />
        </FileExplorer>
      </div>
    );
    expect((await screen.findByRole("alert")).textContent).toContain("出现问题");
    expect(screen.getByText("宿主页面其他内容")).toBeTruthy();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0]?.[1]).toMatchObject({ operation: "render", locationId: null });

    shouldThrow = false;
    fireEvent.click(screen.getByRole("button", { name: "重新加载" }));
    expect(await screen.findByText("恢复正常")).toBeTruthy();
    consoleError.mockRestore();
  });
});
