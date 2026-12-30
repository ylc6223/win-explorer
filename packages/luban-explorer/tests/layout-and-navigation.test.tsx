import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { FileItem } from "@win-explorer/core";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type LubanExplorerAdapter,
  LubanFileExplorer,
  type LubanFileMeta,
  LubanWindow,
} from "../src";

afterEach(cleanup);

function createFixture() {
  const adapter = new MemoryAdapter({
    seed: {
      docs: {
        "report.pdf": "pdf",
      },
      "disk-z": {
        "model.glb": "glb",
      },
      "urgent-plan.docx": "plan",
      "secret.tmp": "hidden",
      "readme.md": "hello",
    },
  });

  // 为测试条目补充 FileItem.meta 扩展属性
  const urgentMeta: Record<string, unknown> = { tagIds: ["urgent"] } satisfies LubanFileMeta;
  const hiddenMeta: Record<string, unknown> = {
    hidden: true,
    tagIds: ["urgent"],
  } satisfies LubanFileMeta;
  const refMeta: Record<string, unknown> = { tagIds: ["reference"] } satisfies LubanFileMeta;
  const origList = adapter.list.bind(adapter);
  adapter.list = async (path, opts) => {
    const result = await origList(path, opts);
    return {
      ...result,
      items: result.items.map((item) => {
        if (item.path === "/urgent-plan.docx") return { ...item, meta: urgentMeta };
        if (item.path === "/secret.tmp") return { ...item, meta: hiddenMeta };
        if (item.path === "/readme.md") return { ...item, meta: refMeta };
        return item;
      }),
    };
  };

  const lubanAdapter: LubanExplorerAdapter = {
    drives: {
      list: async () => [
        {
          id: "public",
          label: "public",
          rootPath: "/",
          usedBytes: 40 * 1024 ** 3,
          totalBytes: 100 * 1024 ** 3,
        },
        {
          id: "disk-z",
          label: "项目盘 Z",
          rootPath: "/disk-z",
          usedBytes: 25 * 1024 ** 3,
          totalBytes: 50 * 1024 ** 3,
        },
      ],
    },
    tags: {
      list: async () => [
        { id: "urgent", name: "紧急", color: "var(--luban-tag-urgent)", count: 2 },
        { id: "reference", name: "参考资料", color: "var(--luban-tag-reference)", count: 1 },
      ],
    },
  };

  return { adapter, lubanAdapter };
}

describe("LubanFileExplorer 独立窗口壳与内嵌模式", () => {
  it("包在 LubanWindow 内时显示标题栏且默认展开侧栏，独立使用时隐藏标题栏且默认收起侧栏", () => {
    const { adapter, lubanAdapter } = createFixture();
    const { container, rerender } = render(
      <LubanWindow title="LUBAN 文件管理">
        <LubanFileExplorer adapter={adapter} lubanAdapter={lubanAdapter} />
      </LubanWindow>
    );

    expect(container.querySelector('[data-slot="title-bar"]')).not.toBeNull();
    expect(screen.getByText("LUBAN 文件管理")).toBeTruthy();
    expect(container.querySelector('[data-slot="sidebar-nav"]')).not.toBeNull();
    expect(container.querySelector('[data-slot="preview-pane"]')).toBeNull();

    // 点击侧栏与预览开关可切换显示状态
    fireEvent.click(screen.getByRole("button", { name: "切换侧边栏" }));
    expect(container.querySelector('[data-slot="sidebar-nav"]')).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "切换预览面板" }));
    expect(container.querySelector('[data-slot="preview-pane"]')).not.toBeNull();

    rerender(<LubanFileExplorer key="embedded" adapter={adapter} lubanAdapter={lubanAdapter} />);
    expect(container.querySelector('[data-slot="title-bar"]')).toBeNull();
    expect(container.querySelector('[data-slot="sidebar-nav"]')).toBeNull();
  });
});

describe("LubanFileExplorer 侧栏磁盘与标签筛选", () => {
  it("展示磁盘卡片与容量、点击切换目录，未提供 drives/tags 时自动隐藏分组", async () => {
    const { adapter, lubanAdapter } = createFixture();
    const onNavigate = vi.fn();
    const { container, rerender } = render(
      <LubanFileExplorer
        adapter={adapter}
        lubanAdapter={lubanAdapter}
        defaultSidebarOpen
        onNavigate={onNavigate}
      />
    );

    const diskZ = await waitFor(() => {
      const el = container.querySelector('[data-drive-id="disk-z"]');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    expect(diskZ.textContent).toContain("25 GB 可用 · 共 50 GB");

    fireEvent.click(diskZ);
    await waitFor(() => {
      expect(onNavigate).toHaveBeenCalledWith("/disk-z");
      expect(screen.getByText("model.glb")).toBeTruthy();
    });
    expect(diskZ.getAttribute("data-selected")).toBe("true");
    expect(
      container.querySelector('[data-drive-id="public"]')?.getAttribute("data-selected")
    ).toBeNull();

    // 未提供 lubanAdapter 时不渲染磁盘空间和标签分组
    rerender(<LubanFileExplorer key="no-ext" adapter={adapter} defaultSidebarOpen />);
    expect(screen.queryByText("磁盘空间")).toBeNull();
    expect(screen.queryByText("标签")).toBeNull();
  });

  it("无 listFilesByTag 时回退按 meta.tagIds 筛选，有 listFilesByTag 时优先调用扩展接口", async () => {
    const { adapter, lubanAdapter } = createFixture();
    const { container } = render(
      <LubanFileExplorer adapter={adapter} lubanAdapter={lubanAdapter} defaultSidebarOpen />
    );

    await waitFor(() => {
      expect(screen.getByText("urgent-plan.docx")).toBeTruthy();
    });

    const urgentBtn = await waitFor(() => {
      const el = container.querySelector('[data-tag-id="urgent"]');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    fireEvent.click(urgentBtn);

    await waitFor(() => {
      expect(container.querySelector('[data-slot="active-tag-chip"]')).not.toBeNull();
      expect(screen.getByText("urgent-plan.docx")).toBeTruthy();
      expect(screen.queryByText("readme.md")).toBeNull();
      // 默认隐藏 meta.hidden === true 条目
      expect(screen.queryByText("secret.tmp")).toBeNull();
    });

    // 再次点击退出标签筛选
    fireEvent.click(urgentBtn);
    await waitFor(() => {
      expect(screen.getByText("readme.md")).toBeTruthy();
    });

    // 测试 listFilesByTag 分支
    const taggedItem: FileItem = {
      path: "/remote/urgent-spec.pdf",
      name: "urgent-spec.pdf",
      kind: "file",
    };
    const listFilesByTag = vi.fn(async () => [taggedItem]);
    const extAdapter: LubanExplorerAdapter = {
      ...lubanAdapter,
      tags: {
        list: lubanAdapter.tags?.list ?? (async () => []),
        listFilesByTag,
      },
    };
    const second = render(
      <LubanFileExplorer
        key="remote-tag"
        adapter={adapter}
        lubanAdapter={extAdapter}
        defaultSidebarOpen
      />
    );
    const secondUrgentBtn = await waitFor(() => {
      const el = second.container.querySelector('[data-tag-id="urgent"]');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    fireEvent.click(secondUrgentBtn);
    await waitFor(() => {
      expect(listFilesByTag).toHaveBeenCalledWith(
        "urgent",
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
      expect(within(second.container).getByText("urgent-spec.pdf")).toBeTruthy();
    });
  });
});

describe("LubanFileExplorer 隐藏文件过滤、导航与命令栏", () => {
  it("操作菜单中的显示隐藏文件开关可控制 meta.hidden 条目显隐", async () => {
    const { adapter, lubanAdapter } = createFixture();
    render(<LubanFileExplorer adapter={adapter} lubanAdapter={lubanAdapter} />);

    await waitFor(() => {
      expect(screen.getByText("readme.md")).toBeTruthy();
    });
    expect(screen.queryByText("secret.tmp")).toBeNull();

    // 打开“操作”下拉菜单（Radix DropdownMenu 用 pointerDown 触发）
    const actionBtn = screen.getByRole("button", { name: "操作" });
    fireEvent.pointerDown(actionBtn, { button: 0, ctrlKey: false });
    const menuItem = await screen.findByRole("menuitemcheckbox", { name: "显示隐藏文件" });
    fireEvent.click(menuItem);

    await waitFor(() => {
      expect(screen.getByText("secret.tmp")).toBeTruthy();
    });

    // 再次关闭
    fireEvent.pointerDown(actionBtn, { button: 0, ctrlKey: false });
    const menuItemAgain = await screen.findByRole("menuitemcheckbox", { name: "显示隐藏文件" });
    fireEvent.click(menuItemAgain);

    await waitFor(() => {
      expect(screen.queryByText("secret.tmp")).toBeNull();
    });
  });

  it("地址栏点击空白进入编辑态支持 Enter 跳转与 Esc 取消，搜索框支持输入与清空", async () => {
    const { adapter } = createFixture();
    const onNavigate = vi.fn();
    const { container } = render(<LubanFileExplorer adapter={adapter} onNavigate={onNavigate} />);

    await waitFor(() => {
      expect(screen.getByText("docs")).toBeTruthy();
    });

    // 点击地址栏空白进入编辑态，按 Esc 取消
    const addressBar = container.querySelector('[data-slot="address-bar"]') as HTMLElement;
    fireEvent.click(addressBar);
    const input = screen.getByLabelText("地址栏路径输入") as HTMLInputElement;
    expect(input.value).toBe("/");
    fireEvent.keyDown(input, { key: "Escape" });
    expect(container.querySelector('[data-slot="address-bar"]')).not.toBeNull();

    // 再次进入编辑态并输入 /docs 回车跳转
    fireEvent.click(container.querySelector('[data-slot="address-bar"]') as HTMLElement);
    const input2 = screen.getByLabelText("地址栏路径输入") as HTMLInputElement;
    fireEvent.change(input2, { target: { value: "/docs" } });
    fireEvent.keyDown(input2, { key: "Enter" });

    await waitFor(() => {
      expect(onNavigate).toHaveBeenCalledWith("/docs");
      expect(screen.getByText("report.pdf")).toBeTruthy();
    });

    // 面包屑点击返回根目录
    fireEvent.click(screen.getByRole("button", { name: "全部文件" }));
    await waitFor(() => {
      expect(onNavigate).toHaveBeenCalledWith("/");
    });

    // 搜索输入与一键清空
    const searchInput = screen.getByLabelText("搜索") as HTMLInputElement;
    fireEvent.change(searchInput, { target: { value: "report" } });
    await waitFor(() => {
      expect(screen.getByText("report.pdf")).toBeTruthy();
    });
    const clearBtn = screen.getByRole("button", { name: "清空搜索" });
    fireEvent.click(clearBtn);
    await waitFor(() => {
      expect(searchInput.value).toBe("");
    });
  });

  it("renderCommandBarActions 插槽传入时渲染并回传上下文，未传入时不占位", async () => {
    const { adapter } = createFixture();
    const onPrimaryClick = vi.fn();
    const { container, rerender } = render(
      <LubanFileExplorer adapter={adapter} initialPath="/docs" />
    );

    expect(container.querySelector('[data-slot="command-bar-biz-actions"]')).toBeNull();

    rerender(
      <LubanFileExplorer
        key="with-action"
        adapter={adapter}
        initialPath="/docs"
        renderCommandBarActions={(ctx) => (
          <button type="button" onClick={() => onPrimaryClick(ctx)}>
            WebApp Pro
          </button>
        )}
      />
    );

    const btn = screen.getByRole("button", { name: "WebApp Pro" });
    fireEvent.click(btn);
    expect(onPrimaryClick).toHaveBeenCalledWith({
      currentPath: "/docs",
      selectedItems: [],
    });
  });
});
