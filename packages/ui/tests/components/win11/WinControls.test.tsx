// @vitest-environment jsdom
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WinButton } from "../../../src/components/win11/WinButton";
import { WinCheckbox } from "../../../src/components/win11/WinCheckbox";
import { WinDivider } from "../../../src/components/win11/WinDivider";
import { WinInput } from "../../../src/components/win11/WinInput";

afterEach(() => {
  cleanup();
});

describe("WinButton 封装层行为", () => {
  it("默认 type 为 button，正常响应点击并在 disabled 时阻止触发", () => {
    const onClick = vi.fn();
    const { container, rerender } = render(
      <WinButton variant="accent" size="sm" onClick={onClick}>
        确定
      </WinButton>
    );

    const button = within(container).getByRole("button", { name: "确定" }) as HTMLButtonElement;
    expect(button.type).toBe("button");
    expect(button.className).toContain("we:bg-we-accent");

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <WinButton variant="accent" size="sm" disabled onClick={onClick}>
        确定
      </WinButton>
    );
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("WinInput 封装层行为", () => {
  it("支持前置图标、尾部内容与输入变更回调", () => {
    const onChange = vi.fn();
    const { container } = render(
      <WinInput
        aria-label="搜索"
        placeholder="输入关键词"
        leadingIcon={<span data-testid="leading">L</span>}
        trailingSlot={<span data-testid="trailing">R</span>}
        onChange={onChange}
      />
    );

    expect(within(container).getByTestId("leading").textContent).toBe("L");
    expect(within(container).getByTestId("trailing").textContent).toBe("R");

    const input = within(container).getByRole("textbox", { name: "搜索" }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "方案" } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(input.value).toBe("方案");
  });

  it("readOnly 模式下保持只读属性并禁用聚焦下划线样式", () => {
    const { container } = render(<WinInput aria-label="只读框" readOnly value="固定内容" />);
    const input = within(container).getByRole("textbox", { name: "只读框" }) as HTMLInputElement;
    expect(input.readOnly).toBe(true);
    expect(input.className).toContain("we:cursor-default");
    expect(input.parentElement?.className).not.toContain("we:focus-within:bg-we-elevated");
  });
});

describe("WinDivider 封装层行为", () => {
  it("默认渲染水平分割线，并支持切换为垂直分割线", () => {
    const { container, rerender } = render(<WinDivider />);
    const divider = container.querySelector('[data-slot="separator"]');
    expect(divider?.getAttribute("data-orientation")).toBe("horizontal");

    rerender(<WinDivider orientation="vertical" />);
    expect(divider?.getAttribute("data-orientation")).toBe("vertical");
  });
});

describe("WinCheckbox 封装层行为", () => {
  it("支持 sm 与 default 尺寸，并正确响应勾选切换与禁用态", () => {
    const onCheckedChange = vi.fn();
    const { container, rerender } = render(
      <WinCheckbox
        size="sm"
        aria-label="选择文件"
        checked={false}
        onCheckedChange={onCheckedChange}
      />
    );

    const checkbox = within(container).getByRole("checkbox", { name: "选择文件" });
    expect(checkbox.getAttribute("data-size")).toBe("sm");
    expect(checkbox.getAttribute("data-state")).toBe("unchecked");

    fireEvent.click(checkbox);
    expect(onCheckedChange).toHaveBeenCalledWith(true);

    rerender(
      <WinCheckbox
        size="default"
        aria-label="选择文件"
        checked
        disabled
        onCheckedChange={onCheckedChange}
      />
    );
    expect(checkbox.getAttribute("data-size")).toBe("default");
    expect(checkbox.getAttribute("data-state")).toBe("checked");
    fireEvent.click(checkbox);
    expect(onCheckedChange).toHaveBeenCalledTimes(1);
  });
});
