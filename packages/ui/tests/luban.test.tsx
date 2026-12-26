// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LubanButton,
  LubanCheckbox,
  LubanDialog,
  LubanDialogBody,
  LubanDialogContent,
  LubanDialogDescription,
  LubanDialogFooter,
  LubanDialogHeader,
  LubanDialogTitle,
  LubanDropdownMenu,
  LubanDropdownMenuContent,
  LubanDropdownMenuItem,
  LubanDropdownMenuTrigger,
  LubanInput,
  LubanPortalProvider,
  LubanSplitButton,
  LubanSwitch,
  LubanToastViewport,
} from "../src/luban";

afterEach(cleanup);

function PortalHost({ children }: { children: React.ReactNode }) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  return (
    <div ref={setContainer} data-testid="portal-host" className="le-root" data-theme="luban-light">
      <LubanPortalProvider container={container} theme="luban-light">
        {children}
      </LubanPortalProvider>
    </div>
  );
}

describe("LubanButton 与 LubanSplitButton", () => {
  it("渲染多种变体与禁用态并触发点击", () => {
    const onClick = vi.fn();
    render(
      <>
        <LubanButton variant="primary" onClick={onClick}>
          确认
        </LubanButton>
        <LubanButton variant="outline" size="icon" aria-label="刷新" disabled>
          R
        </LubanButton>
      </>
    );

    const confirmBtn = screen.getByRole("button", { name: "确认" });
    fireEvent.click(confirmBtn);
    expect(onClick).toHaveBeenCalledTimes(1);

    const disabledBtn = screen.getByRole("button", { name: "刷新" }) as HTMLButtonElement;
    expect(disabledBtn.disabled).toBe(true);
  });

  it("分裂按钮主操作与下拉按钮独立响应", () => {
    const onMainClick = vi.fn();
    const onDropdownClick = vi.fn();

    render(
      <LubanSplitButton
        onClick={onMainClick}
        onDropdownClick={onDropdownClick}
        dropdownAriaLabel="展开新建菜单"
      >
        新建文件夹
      </LubanSplitButton>
    );

    fireEvent.click(screen.getByRole("button", { name: "新建文件夹" }));
    fireEvent.click(screen.getByRole("button", { name: "展开新建菜单" }));

    expect(onMainClick).toHaveBeenCalledTimes(1);
    expect(onDropdownClick).toHaveBeenCalledTimes(1);
  });
});

describe("LubanInput、LubanCheckbox 与 LubanSwitch", () => {
  it("输入框支持受控值、前后插槽与校验出错标记", () => {
    const onChange = vi.fn();
    render(
      <LubanInput
        aria-label="搜索"
        value="模型"
        onChange={onChange}
        invalid
        leadingIcon={<span data-testid="lead-icon">S</span>}
        trailingSlot={<span data-testid="trail-slot">×</span>}
      />
    );

    const input = screen.getByRole("textbox", { name: "搜索" });
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByTestId("lead-icon")).not.toBeNull();
    expect(screen.getByTestId("trail-slot")).not.toBeNull();
    fireEvent.change(input, { target: { value: "图纸" } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("复选框与开关支持点击切换状态", () => {
    const onCheckboxChange = vi.fn();
    const onSwitchChange = vi.fn();

    render(
      <>
        <LubanCheckbox aria-label="记住选择" checked={false} onCheckedChange={onCheckboxChange} />
        <LubanSwitch aria-label="显示隐藏文件" checked={false} onCheckedChange={onSwitchChange} />
      </>
    );

    fireEvent.click(screen.getByRole("checkbox", { name: "记住选择" }));
    fireEvent.click(screen.getByRole("switch", { name: "显示隐藏文件" }));

    expect(onCheckboxChange).toHaveBeenCalledWith(true);
    expect(onSwitchChange).toHaveBeenCalledWith(true);
  });
});

describe("Portal 作用域与浮层控件", () => {
  it("LubanDialog 打开时渲染在 .le-root 容器内并继承 data-theme", () => {
    render(
      <PortalHost>
        <LubanDialog open>
          <LubanDialogContent>
            <LubanDialogHeader>
              <LubanDialogTitle>删除确认</LubanDialogTitle>
            </LubanDialogHeader>
            <LubanDialogBody>
              <LubanDialogDescription>确认删除所选文件吗？</LubanDialogDescription>
            </LubanDialogBody>
            <LubanDialogFooter>
              <LubanButton variant="outline">取消</LubanButton>
              <LubanButton variant="danger">删除</LubanButton>
            </LubanDialogFooter>
          </LubanDialogContent>
        </LubanDialog>
      </PortalHost>
    );

    const host = screen.getByTestId("portal-host");
    const content = screen.getByRole("dialog");
    expect(host.contains(content)).toBe(true);
    expect(content.getAttribute("data-theme")).toBe("luban-light");
    const overlay = document.querySelector('[data-slot="luban-dialog-overlay"]');
    expect(overlay).not.toBeNull();
    expect(host.contains(overlay)).toBe(true);
  });

  it("LubanDropdownMenu 受控打开时渲染在 .le-root 内且菜单项可点击", () => {
    const onSelect = vi.fn();
    render(
      <PortalHost>
        <LubanDropdownMenu open>
          <LubanDropdownMenuTrigger asChild>
            <LubanButton>操作</LubanButton>
          </LubanDropdownMenuTrigger>
          <LubanDropdownMenuContent>
            <LubanDropdownMenuItem onSelect={onSelect}>新建文件夹</LubanDropdownMenuItem>
          </LubanDropdownMenuContent>
        </LubanDropdownMenu>
      </PortalHost>
    );

    const host = screen.getByTestId("portal-host");
    const item = screen.getByRole("menuitem", { name: "新建文件夹" });
    expect(host.contains(item)).toBe(true);
    fireEvent.click(item);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});

describe("LubanToastViewport", () => {
  it("按级别渲染语义 role 并支持关闭回调", () => {
    const onDismiss = vi.fn();
    render(
      <LubanToastViewport
        items={[
          { id: "t1", tone: "info", message: "已复制路径" },
          { id: "t2", tone: "error", message: "保存失败" },
        ]}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByRole("status").textContent).toContain("已复制路径");
    expect(screen.getByRole("alert").textContent).toContain("保存失败");
    const closeButtons = screen.getAllByRole("button", { name: "关闭提示" });
    const firstClose = closeButtons[0];
    expect(firstClose).toBeDefined();
    if (firstClose) fireEvent.click(firstClose);
    expect(onDismiss).toHaveBeenCalledWith("t1");
  });
});
