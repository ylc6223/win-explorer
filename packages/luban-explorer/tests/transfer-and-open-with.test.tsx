import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LubanFileExplorer } from "../src";
import { getTransferDestinationError } from "../src/components/dialogs/TransferTargetDialog";
import type { LubanExplorerAdapter, LubanFileExplorerErrorHandler } from "../src/types";

afterEach(cleanup);

function createFixture() {
  return new MemoryAdapter({
    seed: {
      docs: {
        nested: {
          "deep.txt": "deep",
        },
        "alpha.txt": "existing-in-docs",
      },
      archive: {
        "old.txt": "old",
      },
      "alpha.txt": "root-alpha",
      "beta.txt": "root-beta",
    },
  });
}

describe("P2 第二批：目标目录弹窗与右键打开方式", () => {
  it("getTransferDestinationError 阻止将文件夹复制或移动到自身或其子目录", () => {
    expect(getTransferDestinationError(["/docs"], null, "copy")).toBe("请选择目标文件夹");
    expect(getTransferDestinationError(["/docs"], "/docs", "copy")).toContain("自己或它的子文件夹");
    expect(getTransferDestinationError(["/docs"], "/docs/nested", "move")).toContain(
      "自己或它的子文件夹"
    );
    expect(getTransferDestinationError(["/docs"], "/archive", "move")).toBeNull();
    expect(getTransferDestinationError(["/docs"], "/", "copy")).toBeNull();
  });

  it("右键“复制到...”支持展开目录树、就地新建文件夹并将文件复制到新建目录", async () => {
    const adapter = createFixture();
    const { container } = render(<LubanFileExplorer adapter={adapter} defaultViewMode="details" />);

    await waitFor(() => {
      expect(screen.getByText("beta.txt")).toBeTruthy();
    });

    // 右键 beta.txt，校验快捷操作栏包含第 6 个“属性”按钮
    const betaRow = container.querySelector('[data-path="/beta.txt"]') as HTMLElement;
    fireEvent.contextMenu(betaRow);

    const quickBar = await screen.findByRole("menuitem", { name: "属性" });
    expect(quickBar).toBeTruthy();

    // 悬停/点击“复制到/移动到...”子菜单并选择“复制到...”
    const transferTrigger = await screen.findByRole("menuitem", { name: "复制到/移动到..." });
    fireEvent.pointerMove(transferTrigger);
    fireEvent.click(transferTrigger);

    const copyToItem = await screen.findByRole("menuitem", { name: "复制到..." });
    fireEvent.click(copyToItem);

    // 弹窗打开
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("复制到 请选择目的地...")).toBeTruthy();

    // 在弹窗目录树中选中 /archive
    const archiveTreeRow = (await waitFor(() => {
      const el = dialog.querySelector('[data-slot="transfer-tree-row"][data-path="/archive"]');
      expect(el).not.toBeNull();
      return el;
    })) as HTMLElement;
    fireEvent.click(archiveTreeRow);

    // 点击“新建文件夹”，在 /archive 下直接在目录树内插入就地编辑行
    fireEvent.click(within(dialog).getByRole("button", { name: "新建文件夹" }));
    const inlineRow = (await waitFor(() => {
      const el = dialog.querySelector('[data-slot="transfer-tree-new-folder-row"]');
      expect(el).not.toBeNull();
      return el;
    })) as HTMLElement;
    const folderInput = within(inlineRow).getByRole("textbox", {
      name: "新文件夹名称",
    }) as HTMLInputElement;
    expect(folderInput.value).toBe("新建文件夹");

    // 输入非法名称按 Enter：保持编辑态并在输入框下方紧贴显示错误浮层
    fireEvent.change(folderInput, { target: { value: "bad:name" } });
    fireEvent.keyDown(folderInput, { key: "Enter" });
    await waitFor(() => {
      const err = dialog.querySelector('[data-slot="transfer-tree-new-folder-error"]');
      expect(err).not.toBeNull();
    });

    // 改为合法名称后失焦：自动按当前名称提交创建并自动选中新目录
    fireEvent.change(folderInput, { target: { value: "2026备份" } });
    fireEvent.blur(folderInput);

    await waitFor(() => {
      expect(
        dialog.querySelector(
          '[data-slot="transfer-tree-row"][data-path="/archive/2026备份"][data-selected="true"]'
        )
      ).not.toBeNull();
    });

    // 再次点“新建文件夹”后按 Esc：仅取消就地新建，不关闭外层弹窗
    fireEvent.click(within(dialog).getByRole("button", { name: "新建文件夹" }));
    const escInput = (await waitFor(() => {
      const el = dialog.querySelector('input[aria-label="新文件夹名称"]');
      expect(el).not.toBeNull();
      return el;
    })) as HTMLInputElement;
    fireEvent.keyDown(escInput, { key: "Escape" });
    await waitFor(() => {
      expect(dialog.querySelector('[data-slot="transfer-tree-new-folder-row"]')).toBeNull();
    });
    expect(screen.getByRole("dialog")).toBeTruthy();

    // 确认复制
    fireEvent.click(within(dialog).getByRole("button", { name: "确定" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(await screen.findByText("已复制 1 个项目")).toBeTruthy();

    // 验证目标目录中确实存在 beta.txt
    const copiedList = await adapter.list("/archive/2026备份");
    expect(copiedList.items.some((item) => item.name === "beta.txt")).toBe(true);
  });

  it("右键“移动到...”对文件夹禁止选入自身或子目录，对同名冲突复用冲突处理弹窗", async () => {
    const adapter = createFixture();
    const { container } = render(<LubanFileExplorer adapter={adapter} defaultViewMode="details" />);

    await waitFor(() => {
      expect(screen.getByText("docs")).toBeTruthy();
    });

    // 1. 对 /docs 右键 -> 移动到... -> 选中 /docs 自身，校验确定按钮禁用并提示错误
    fireEvent.contextMenu(container.querySelector('[data-path="/docs"]') as HTMLElement);
    const transferTrigger1 = await screen.findByRole("menuitem", { name: "复制到/移动到..." });
    fireEvent.pointerMove(transferTrigger1);
    fireEvent.click(transferTrigger1);
    fireEvent.click(await screen.findByRole("menuitem", { name: "移动到..." }));

    const dialog1 = await screen.findByRole("dialog");
    expect(within(dialog1).getByText("移动到 请选择目的地...")).toBeTruthy();

    const docsTreeRow = (await waitFor(() => {
      const el = dialog1.querySelector('[data-slot="transfer-tree-row"][data-path="/docs"]');
      expect(el).not.toBeNull();
      return el;
    })) as HTMLElement;
    fireEvent.click(docsTreeRow);

    expect(within(dialog1).getByRole("alert").textContent).toContain("自己或它的子文件夹");
    expect(
      (within(dialog1).getByRole("button", { name: "确定" }) as HTMLButtonElement).disabled
    ).toBe(true);

    // 取消第一个弹窗
    fireEvent.click(within(dialog1).getByRole("button", { name: "取消" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    // 2. 对 /alpha.txt 右键 -> 移动到... -> 选中存在同名 alpha.txt 的 /docs -> 冲突弹窗选“保留两者”
    fireEvent.contextMenu(container.querySelector('[data-path="/alpha.txt"]') as HTMLElement);
    const transferTrigger2 = await screen.findByRole("menuitem", { name: "复制到/移动到..." });
    fireEvent.pointerMove(transferTrigger2);
    fireEvent.click(transferTrigger2);
    fireEvent.click(await screen.findByRole("menuitem", { name: "移动到..." }));

    const dialog2 = await screen.findByRole("dialog");
    const docsTreeRow2 = (await waitFor(() => {
      const el = dialog2.querySelector('[data-slot="transfer-tree-row"][data-path="/docs"]');
      expect(el).not.toBeNull();
      return el;
    })) as HTMLElement;
    fireEvent.click(docsTreeRow2);
    fireEvent.click(within(dialog2).getByRole("button", { name: "确定" }));

    // 弹出同名冲突弹窗，点击“保留两者”
    const keepBothBtn = await screen.findByRole("button", { name: /保留两者/ });
    fireEvent.click(keepBothBtn);

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    const docsItems = await adapter.list("/docs");
    expect(docsItems.items.filter((item) => item.name.startsWith("alpha")).length).toBe(2);
    const rootItems = await adapter.list("/");
    expect(rootItems.items.some((item) => item.name === "alpha.txt")).toBe(false);
  });

  it("右键“打开方式”子菜单动态加载应用选项、触发 open 回调，文件夹禁用，异常走统一错误出口", async () => {
    const adapter = createFixture();
    const openSpy = vi.fn().mockResolvedValue(undefined);
    const listOptionsSpy = vi.fn().mockResolvedValue([
      { id: "vscode", label: "VS Code" },
      { id: "notepad", label: "记事本" },
    ]);
    const lubanAdapter: LubanExplorerAdapter = {
      openWith: {
        listOptions: listOptionsSpy,
        open: openSpy,
      },
    };

    const { container } = render(
      <LubanFileExplorer adapter={adapter} lubanAdapter={lubanAdapter} defaultViewMode="details" />
    );

    await waitFor(() => {
      expect(screen.getByText("alpha.txt")).toBeTruthy();
    });

    // 对普通文件右键，展开“打开方式”并点击 VS Code
    fireEvent.contextMenu(container.querySelector('[data-path="/alpha.txt"]') as HTMLElement);
    const openWithTrigger = await screen.findByRole("menuitem", { name: "打开方式" });
    expect(openWithTrigger.getAttribute("data-disabled")).toBeNull();
    fireEvent.pointerMove(openWithTrigger);
    fireEvent.click(openWithTrigger);

    const vscodeItem = await screen.findByRole("menuitem", { name: "VS Code" });
    fireEvent.click(vscodeItem);

    await waitFor(() => {
      expect(openSpy).toHaveBeenCalledTimes(1);
    });
    expect(openSpy.mock.calls[0]?.[0]?.path).toBe("/alpha.txt");
    expect(openSpy.mock.calls[0]?.[1]).toBe("vscode");

    // 对文件夹右键，“打开方式”应为禁用状态
    fireEvent.contextMenu(container.querySelector('[data-path="/docs"]') as HTMLElement);
    const openWithFolderTrigger = await screen.findByRole("menuitem", { name: "打开方式" });
    expect(openWithFolderTrigger.getAttribute("data-disabled")).not.toBeNull();
  });

  it("未提供 openWith 能力时不渲染“打开方式”，listOptions 失败时经由 onError 上报", async () => {
    const adapter = createFixture();
    const { container, unmount } = render(
      <LubanFileExplorer adapter={adapter} defaultViewMode="details" />
    );

    await waitFor(() => {
      expect(screen.getByText("alpha.txt")).toBeTruthy();
    });

    fireEvent.contextMenu(container.querySelector('[data-path="/alpha.txt"]') as HTMLElement);
    await screen.findByRole("menuitem", { name: "打开" });
    expect(screen.queryByRole("menuitem", { name: "打开方式" })).toBeNull();
    unmount();

    // listOptions 失败时通过 onError 上报
    const onError = vi.fn<LubanFileExplorerErrorHandler>(() => false);
    const failingAdapter: LubanExplorerAdapter = {
      openWith: {
        listOptions: vi.fn().mockRejectedValue(new Error("boom")),
        open: vi.fn(),
      },
    };
    const { container: container2 } = render(
      <LubanFileExplorer
        adapter={adapter}
        lubanAdapter={failingAdapter}
        onError={onError}
        defaultViewMode="details"
      />
    );

    await waitFor(() => {
      expect(screen.getByText("alpha.txt")).toBeTruthy();
    });

    fireEvent.contextMenu(container2.querySelector('[data-path="/alpha.txt"]') as HTMLElement);
    await waitFor(() => {
      expect(onError).toHaveBeenCalledTimes(1);
    });
    expect(onError.mock.calls[0]?.[1]?.operation).toBe("openWithList");
  });

  it("增强版目标目录弹窗支持路径栏输入定位、隐藏/显示路径，以及工具栏重命名与删除文件夹", async () => {
    const adapter = createFixture();
    const { container } = render(<LubanFileExplorer adapter={adapter} defaultViewMode="details" />);

    await waitFor(() => {
      expect(screen.getByText("beta.txt")).toBeTruthy();
    });

    fireEvent.contextMenu(container.querySelector('[data-path="/beta.txt"]') as HTMLElement);
    const transferTrigger = await screen.findByRole("menuitem", { name: "复制到/移动到..." });
    fireEvent.pointerMove(transferTrigger);
    fireEvent.click(transferTrigger);
    fireEvent.click(await screen.findByRole("menuitem", { name: "复制到..." }));

    const dialog = await screen.findByRole("dialog");

    // 1. 通过顶部目标路径栏输入 /docs/nested 回车自动展开并选中
    const pathInput = within(dialog).getByRole("textbox", { name: "目标路径" }) as HTMLInputElement;
    fireEvent.change(pathInput, { target: { value: "/docs/nested" } });
    fireEvent.submit(pathInput.closest("form") as HTMLFormElement);

    await waitFor(() => {
      expect(
        dialog.querySelector(
          '[data-slot="transfer-tree-row"][data-path="/docs/nested"][data-selected="true"]'
        )
      ).not.toBeNull();
    });

    // 2. 点击“隐藏路径”隐藏输入框，再点“显示路径”恢复
    fireEvent.click(within(dialog).getByRole("button", { name: "隐藏路径" }));
    expect(within(dialog).queryByRole("textbox", { name: "目标路径" })).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "显示路径" }));
    expect(within(dialog).getByRole("textbox", { name: "目标路径" })).toBeTruthy();

    // 3. 工具栏重命名当前选中的 /docs/nested 为 /docs/nested-renamed
    fireEvent.click(within(dialog).getByRole("button", { name: "重命名文件夹" }));
    const renameInput = (await waitFor(() => {
      const el = dialog.querySelector('input[aria-label="重命名文件夹"]');
      expect(el).not.toBeNull();
      return el;
    })) as HTMLInputElement;
    fireEvent.change(renameInput, { target: { value: "nested-renamed" } });
    fireEvent.keyDown(renameInput, { key: "Enter" });

    await waitFor(() => {
      expect(
        dialog.querySelector(
          '[data-slot="transfer-tree-row"][data-path="/docs/nested-renamed"][data-selected="true"]'
        )
      ).not.toBeNull();
    });

    // 4. 工具栏删除 /docs/nested-renamed，自动回退选中父目录 /docs
    fireEvent.click(within(dialog).getByRole("button", { name: "删除文件夹" }));
    await waitFor(() => {
      expect(
        dialog.querySelector('[data-slot="transfer-tree-row"][data-path="/docs/nested-renamed"]')
      ).toBeNull();
      expect(
        dialog.querySelector(
          '[data-slot="transfer-tree-row"][data-path="/docs"][data-selected="true"]'
        )
      ).not.toBeNull();
    });
  });
});
