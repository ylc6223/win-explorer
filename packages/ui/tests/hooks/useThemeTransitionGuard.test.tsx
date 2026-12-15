// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useThemeTransitionGuard } from "../../src/hooks/use-theme-transition-guard";

function GuardHarness({
  theme,
  material,
}: {
  theme?: string;
  material?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  useThemeTransitionGuard(ref, theme, material);
  return <div ref={ref} data-testid="root" data-theme={theme} data-material={material} />;
}

describe("useThemeTransitionGuard", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("首次挂载不设置禁用标记，切换主题时同步设置并在下一拍移除", () => {
    vi.useFakeTimers();

    const { getByTestId, rerender } = render(<GuardHarness theme="win11-light" material="mica" />);
    const root = getByTestId("root");

    expect(root.getAttribute("data-theme-switching")).toBeNull();

    rerender(<GuardHarness theme="win11-dark" material="mica" />);
    expect(root.getAttribute("data-theme-switching")).toBe("true");

    act(() => {
      vi.runAllTimers();
    });
    expect(root.getAttribute("data-theme-switching")).toBeNull();
  });

  it("切换材质时也会同步触发并在连续切换时清理旧定时器", () => {
    vi.useFakeTimers();

    const { getByTestId, rerender } = render(<GuardHarness theme="win11-light" material="mica" />);
    const root = getByTestId("root");

    rerender(<GuardHarness theme="win11-light" material="solid" />);
    expect(root.getAttribute("data-theme-switching")).toBe("true");

    rerender(<GuardHarness theme="win11-dark" material="solid" />);
    expect(root.getAttribute("data-theme-switching")).toBe("true");

    act(() => {
      vi.runAllTimers();
    });
    expect(root.getAttribute("data-theme-switching")).toBeNull();
  });
});
