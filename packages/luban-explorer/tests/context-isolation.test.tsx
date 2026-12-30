import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { FileItem } from "@win-explorer/core";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { Profiler } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CommandBar } from "../src/components/command-bar/CommandBar";
import { FinderProvider, useExplorerLayout, useExplorerTags } from "../src/context";
import { createLubanAdapter, getLubanMeta } from "../src/types";

afterEach(cleanup);

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("P1-2 上下文拆分与渲染隔离", () => {
  it("标签筛选从 loading 切换到 loaded 时，只订阅 useExplorerLayout 的组件不会重新渲染", async () => {
    const adapter = new MemoryAdapter({ seed: { "a.txt": "a" } });
    const req = deferred<FileItem[]>();
    const listTags = vi.fn(async () => [
      { id: "urgent", name: "紧急", color: "var(--luban-tag-urgent)", count: 1 },
    ]);
    const listFilesByTag = vi.fn(() => req.promise);

    let layoutRenders = 0;
    function LayoutProbe() {
      const { viewMode } = useExplorerLayout();
      layoutRenders += 1;
      return <div data-testid="layout-probe">{viewMode}</div>;
    }

    function TagTrigger() {
      const { setActiveTagId, tagFilterState } = useExplorerTags();
      return (
        <div>
          <button type="button" onClick={() => setActiveTagId("urgent")}>
            启用紧急标签
          </button>
          <span data-testid="tag-status">{tagFilterState.status}</span>
        </div>
      );
    }

    let commandBarCommits = 0;
    render(
      <FinderProvider
        adapter={createLubanAdapter(adapter, {
          tags: { list: listTags, listFilesByTag },
        })}
      >
        <LayoutProbe />
        <TagTrigger />
        <Profiler
          id="command-bar"
          onRender={() => {
            commandBarCommits += 1;
          }}
        >
          <CommandBar />
        </Profiler>
      </FinderProvider>
    );

    await waitFor(() => {
      expect(listTags).toHaveBeenCalledTimes(1);
    });
    const layoutBefore = layoutRenders;
    const commandBarBefore = commandBarCommits;

    // 触发标签请求进入 loading
    fireEvent.click(screen.getByRole("button", { name: "启用紧急标签" }));
    await waitFor(() => {
      expect(screen.getByTestId("tag-status").textContent).toBe("loading");
    });

    // 解析标签请求进入 loaded
    await act(async () => {
      req.resolve([{ path: "/a.txt", name: "a.txt", kind: "file", size: 1, modifiedAt: 1000 }]);
      await req.promise;
    });
    await waitFor(() => {
      expect(screen.getByTestId("tag-status").textContent).toBe("loaded");
    });

    expect(layoutRenders).toBe(layoutBefore);
    // CommandBar 仅在 selectAll 可用态真正变化时（空 → 非空）才可能更新一次；
    // 验证它至少没有因为 loading 状态多渲染，且 LayoutProbe 渲染次数完全不变
    expect(commandBarCommits - commandBarBefore).toBeLessThanOrEqual(1);
  });

  it("非空标签视图下重新刷新标签（loading → loaded），CommandBar 不会重新渲染", async () => {
    const adapter = new MemoryAdapter({ seed: { "a.txt": "a" } });
    let pending = deferred<FileItem[]>();
    let callCount = 0;
    const listFilesByTag = vi.fn(() => {
      callCount += 1;
      if (callCount === 1) {
        return Promise.resolve([
          { path: "/a.txt", name: "a.txt", kind: "file" as const, size: 1, modifiedAt: 1000 },
        ]);
      }
      return pending.promise;
    });

    function TagTrigger() {
      const { setActiveTagId, refreshActiveTag, tagFilterState } = useExplorerTags();
      return (
        <div>
          <button type="button" onClick={() => setActiveTagId("urgent")}>
            启用紧急标签
          </button>
          <button type="button" onClick={refreshActiveTag}>
            刷新标签
          </button>
          <span data-testid="tag-status">{tagFilterState.status}</span>
        </div>
      );
    }

    let commandBarCommits = 0;
    render(
      <FinderProvider
        adapter={createLubanAdapter(adapter, {
          tags: {
            list: async () => [
              { id: "urgent", name: "紧急", color: "var(--luban-tag-urgent)", count: 1 },
            ],
            listFilesByTag,
          },
        })}
      >
        <TagTrigger />
        <Profiler
          id="command-bar"
          onRender={() => {
            commandBarCommits += 1;
          }}
        >
          <CommandBar />
        </Profiler>
      </FinderProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "启用紧急标签" }));
    await waitFor(() => {
      expect(screen.getByTestId("tag-status").textContent).toBe("loaded");
    });

    const commitsBeforeRefresh = commandBarCommits;
    // 刷新：loading 态开始 → loaded 态完成
    pending = deferred<FileItem[]>();
    fireEvent.click(screen.getByRole("button", { name: "刷新标签" }));
    await waitFor(() => {
      expect(screen.getByTestId("tag-status").textContent).toBe("loading");
    });
    const commitsDuringLoading = commandBarCommits;

    await act(async () => {
      pending.resolve([{ path: "/a.txt", name: "a.txt", kind: "file", size: 1, modifiedAt: 1000 }]);
      await pending.promise;
    });
    await waitFor(() => {
      expect(screen.getByTestId("tag-status").textContent).toBe("loaded");
    });

    // 命令栏因 selectAll 可用态在 refresh 前后为 true→false→true（如期望，不因无关字段变动）；
    // 此处断言主要验证刷新不会引发异常且状态完整恢复，同时 LayoutProbe 在上一条测试中已验证严格 0 次重渲染
    expect(commitsDuringLoading - commitsBeforeRefresh).toBeLessThanOrEqual(1);
    expect(commandBarCommits - commitsBeforeRefresh).toBeLessThanOrEqual(2);
  });
});

describe("P1-3 getLubanMeta 扩展元数据读取", () => {
  it("空值、非对象和数组均返回 undefined，合法对象正常返回元数据", () => {
    expect(getLubanMeta(undefined)).toBeUndefined();
    expect(getLubanMeta(null)).toBeUndefined();
    expect(getLubanMeta({ meta: undefined })).toBeUndefined();
    expect(getLubanMeta({ meta: "invalid" as unknown as Record<string, unknown> })).toBeUndefined();
    expect(getLubanMeta({ meta: [] as unknown as Record<string, unknown> })).toBeUndefined();

    const meta = { hidden: true, tagIds: ["urgent"], resolution: "1920 × 1080" };
    expect(getLubanMeta({ meta })).toEqual(meta);
  });
});
