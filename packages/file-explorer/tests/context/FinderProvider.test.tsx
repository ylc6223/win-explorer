import type { FileItem, FileSystemAdapter } from "@win-explorer/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  type ExplorerViewMode,
  FinderProvider,
  useFinderOpenFile,
  useFinderStore,
  useFinderStoreApi,
  useFinderViewMode,
} from "../../src/context/index";

function createSpyAdapter() {
  const list = vi.fn().mockResolvedValue({ items: [] });
  const watch = vi.fn().mockReturnValue(() => {});
  const dispose = vi.fn();
  const adapter: FileSystemAdapter = { list, watch, dispose };
  return { adapter, list, watch, dispose };
}

describe("FinderProvider 与上下文 Hook", () => {
  it("在 FinderProvider 外调用任意上下文 Hook 时抛出清晰提示", () => {
    function UseStoreApiOutside() {
      useFinderStoreApi();
      return null;
    }
    function UseStoreOutside() {
      useFinderStore((s) => s.currentPath);
      return null;
    }
    function UseViewModeOutside() {
      useFinderViewMode();
      return null;
    }
    function UseOpenFileOutside() {
      useFinderOpenFile();
      return null;
    }

    expect(() => renderToStaticMarkup(<UseStoreApiOutside />)).toThrow(
      /useFinderStoreApi 必须在 <FinderProvider> 内使用/
    );
    expect(() => renderToStaticMarkup(<UseStoreOutside />)).toThrow(
      /useFinderStoreApi 必须在 <FinderProvider> 内使用/
    );
    expect(() => renderToStaticMarkup(<UseViewModeOutside />)).toThrow(
      /useFinderViewMode 必须在 <FinderProvider> 内使用/
    );
    expect(() => renderToStaticMarkup(<UseOpenFileOutside />)).toThrow(
      /useFinderOpenFile 必须在 <FinderProvider> 内使用/
    );
  });

  it("渲染阶段构造 store 不触发网络请求或监听订阅（保持渲染纯净）", () => {
    const { adapter, list, watch, dispose } = createSpyAdapter();

    function Reader() {
      const path = useFinderStore((s) => s.currentPath);
      return <span>{path}</span>;
    }

    const html = renderToStaticMarkup(
      <FinderProvider adapter={adapter} initialPath="/Documents">
        <Reader />
      </FinderProvider>
    );

    expect(html).toBe("<span>/Documents</span>");
    expect(list).not.toHaveBeenCalled();
    expect(watch).not.toHaveBeenCalled();
    expect(dispose).not.toHaveBeenCalled();
  });

  it("同屏多个 FinderProvider 实例的 store 与视图模式完全隔离", () => {
    const a = createSpyAdapter();
    const b = createSpyAdapter();
    const capturedIds: string[] = [];

    function Probe() {
      const storeApi = useFinderStoreApi();
      const path = useFinderStore((s) => s.currentPath);
      const [viewMode] = useFinderViewMode();
      capturedIds.push(storeApi.getState().finderId);
      return (
        <div>
          {path}|{viewMode}
        </div>
      );
    }

    const html = renderToStaticMarkup(
      <>
        <FinderProvider adapter={a.adapter} initialPath="/Alpha" defaultViewMode="details">
          <Probe />
        </FinderProvider>
        <FinderProvider adapter={b.adapter} initialPath="/Beta" defaultViewMode="large-icons">
          <Probe />
        </FinderProvider>
      </>
    );

    expect(html).toBe("<div>/Alpha|details</div><div>/Beta|large-icons</div>");
    expect(capturedIds).toHaveLength(2);
    expect(capturedIds[0]).not.toBe(capturedIds[1]);
  });

  it("受控 viewMode 优先级高于 defaultViewMode", () => {
    const { adapter } = createSpyAdapter();

    function ModeProbe() {
      const [viewMode] = useFinderViewMode();
      return <span>{viewMode}</span>;
    }

    const controlled: ExplorerViewMode = "large-icons";
    const html = renderToStaticMarkup(
      <FinderProvider adapter={adapter} defaultViewMode="details" viewMode={controlled}>
        <ModeProbe />
      </FinderProvider>
    );

    expect(html).toBe("<span>large-icons</span>");
  });

  it("useFinderOpenFile 返回稳定调度函数，传入回调时可正确触发，未传时安全空操作", () => {
    const { adapter } = createSpyAdapter();
    const onOpenFile = vi.fn();
    const sampleFile: FileItem = { path: "/readme.md", name: "readme.md", kind: "file" };

    let capturedWithHandler: ((item: FileItem) => void) | undefined;
    let capturedWithoutHandler: ((item: FileItem) => void) | undefined;

    function CaptureWithHandler() {
      capturedWithHandler = useFinderOpenFile();
      return null;
    }
    function CaptureWithoutHandler() {
      capturedWithoutHandler = useFinderOpenFile();
      return null;
    }

    renderToStaticMarkup(
      <>
        <FinderProvider adapter={adapter} onOpenFile={onOpenFile}>
          <CaptureWithHandler />
        </FinderProvider>
        <FinderProvider adapter={adapter}>
          <CaptureWithoutHandler />
        </FinderProvider>
      </>
    );

    expect(capturedWithHandler).toBeTypeOf("function");
    capturedWithHandler?.(sampleFile);
    expect(onOpenFile).toHaveBeenCalledTimes(1);
    expect(onOpenFile).toHaveBeenCalledWith(sampleFile);

    expect(capturedWithoutHandler).toBeTypeOf("function");
    expect(() => capturedWithoutHandler?.(sampleFile)).not.toThrow();
  });
});
