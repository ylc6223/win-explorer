import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, expect, it, vi } from "vitest";
import { LubanFileExplorer, type LubanFileSystemAdapter, createLubanAdapter } from "../src";
afterEach(cleanup);

const seed = { id: "a", name: "紧急", color: "red", count: 1 };
function show(tags: NonNullable<LubanFileSystemAdapter["tags"]>) {
  const adapter = createLubanAdapter(new MemoryAdapter({ seed: { "local.txt": "a" } }), { tags });
  const onError = vi.fn();
  render(
    <LubanFileExplorer
      adapter={adapter}
      defaultSidebarOpen
      defaultViewMode="details"
      onError={onError}
    />
  );
  return onError;
}
async function manager() {
  await screen.findByRole("button", { name: /紧急/ });
  fireEvent.click(screen.getByText("所有标签"));
  return within(await screen.findByRole("dialog"));
}

it("只读适配器保留筛选，隐藏管理和打标", async () => {
  show({ list: async () => [seed] });
  await screen.findByText("紧急");
  expect(screen.queryByText("所有标签")).toBeNull();
  fireEvent.contextMenu(await screen.findByText("local.txt"));
  await screen.findByText("复制文件地址");
  expect(screen.queryByText("标签…")).toBeNull();
});

it("空名、重名阻止提交，改名、换色与新增保存后同步侧栏", async () => {
  const tags = [{ ...seed }];
  const create = vi.fn(async (fields: { name: string; color: string }) => {
    const tag = { ...fields, id: "b", count: 0 };
    tags.push(tag);
    return tag;
  });
  const update = vi.fn(async (_id: string, patch: Partial<typeof seed>) => {
    tags[0] = { ...seed, ...patch };
    return tags[0];
  });
  show({ list: async () => [...tags], create, update });
  const dialog = await manager();
  fireEvent.click(dialog.getByText(/新标签/));
  const save = dialog.getByText("保存");
  fireEvent.click(save);
  expect(dialog.getByText("标签名称不能为空")).toBeTruthy();
  const input = dialog.getByLabelText("标签名称 2");
  fireEvent.change(input, { target: { value: " 紧急 " } });
  fireEvent.click(save);
  expect(dialog.getByText("标签名称不能重复")).toBeTruthy();
  expect(create).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: " 待处理 " } });
  fireEvent.change(dialog.getByLabelText("标签名称 1"), { target: { value: "已完成" } });
  fireEvent.click(dialog.getByLabelText("修改颜色 已完成"));
  const picker = within(await screen.findByRole("dialog", { name: "选择颜色" }));
  fireEvent.change(picker.getByLabelText("HEX 色值"), { target: { value: "#0B962B" } });
  fireEvent.click(picker.getByText("确定"));
  fireEvent.click(save);
  await screen.findByText("待处理");
  expect(screen.getByText("已完成")).toBeTruthy();
  expect(update).toHaveBeenCalledWith("a", { name: "已完成", color: "#0B962B" });
  expect(create).toHaveBeenCalledTimes(1);
  expect(create).toHaveBeenCalledWith({ name: "待处理", color: "#C71D1D" });
});

it("取消不删除，保存删除当前标签后退出筛选并显示目录", async () => {
  const remove = vi.fn(async () => {});
  show({
    list: async () => (remove.mock.calls.length ? [] : [seed]),
    remove,
    listFilesByTag: async () => [],
  });
  fireEvent.click(await screen.findByText("紧急"));
  const first = await manager();
  fireEvent.click(first.getByLabelText("删除标签 紧急"));
  fireEvent.click(first.getByText("取消"));
  expect(remove).not.toHaveBeenCalled();
  const second = await manager();
  fireEvent.click(second.getByLabelText("删除标签 紧急"));
  fireEvent.click(second.getByText("保存"));
  await screen.findByText("local.txt");
  expect(remove).toHaveBeenCalledWith("a");
  expect(screen.queryByText("紧急")).toBeNull();
});

it("保存失败经统一错误出口上报，保留未提交的输入", async () => {
  const onError = show({
    list: async () => [seed],
    update: async () => {
      throw new Error("拒绝保存");
    },
  });
  const dialog = await manager();
  fireEvent.change(dialog.getByLabelText("标签名称 1"), { target: { value: "新名称" } });
  fireEvent.click(dialog.getByText("保存"));
  await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
  expect(dialog.getByDisplayValue("新名称")).toBeTruthy();
});

it("跨目录多选打标保留原标签，只提交需要补标的屏幕选中项", async () => {
  const assign = vi.fn(async () => {});
  const items = ["/sub/m.glb", "/r.png", "/z.txt"].map((path, i) => ({
    path,
    name: path.split("/").pop() ?? "",
    kind: "file" as const,
    size: 10,
    modifiedAt: 1,
    meta: { tagIds: i === 1 ? ["a", "b"] : ["a"] },
  }));
  show({
    list: async () => [seed, { ...seed, id: "b", name: "已完成" }],
    listFilesByTag: async () => items,
    assign,
  });
  fireEvent.click(await screen.findByText("紧急"));
  const first = await screen.findByText("m.glb");
  fireEvent.click(first);
  fireEvent.click(screen.getByText("r.png"), { ctrlKey: true });
  fireEvent.contextMenu(first);
  fireEvent.click(await screen.findByRole("menuitem", { name: "标签…" }));
  const mixed = await screen.findByRole("menuitemcheckbox", { name: /已完成/ });
  expect(mixed.getAttribute("aria-checked")).toBe("mixed");
  fireEvent.click(mixed);
  await waitFor(() => expect(assign).toHaveBeenCalledWith(["/sub/m.glb"], ["a", "b"]));
  expect(assign).toHaveBeenCalledTimes(1);
});

it("第二个新增请求失败时，重试只提交尚未保存的标签", async () => {
  const create = vi.fn(async (fields: { name: string; color: string }) => {
    if (create.mock.calls.length === 2) throw new Error("保存失败");
    return { ...fields, id: fields.name, count: 0 };
  });
  const onError = show({ list: async () => [seed], create });
  const dialog = await manager();
  for (const name of ["标签甲", "标签乙"]) {
    fireEvent.click(dialog.getByText(/新标签/));
    fireEvent.change(dialog.getAllByRole("textbox").at(-1) as HTMLElement, {
      target: { value: name },
    });
  }
  fireEvent.click(dialog.getByText("保存"));
  await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
  fireEvent.click(dialog.getByText("保存"));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(create.mock.calls.map(([input]) => input.name)).toEqual(["标签甲", "标签乙", "标签乙"]);
});

it("自定义色值支持缩写并校验 HEX、RGB，确定后只修改草稿", async () => {
  const update = vi.fn(async (_id: string, fields: Partial<typeof seed>) => ({
    ...seed,
    ...fields,
  }));
  show({ list: async () => [seed], update });
  const dialog = await manager();
  fireEvent.click(dialog.getByLabelText("修改颜色 紧急"));
  const picker = within(await screen.findByRole("dialog", { name: "选择颜色" }));
  const hex = picker.getByLabelText("HEX 色值");
  const red = picker.getByLabelText("R");
  const ok = picker.getByText("确定").closest("button");
  fireEvent.change(hex, { target: { value: "#XYZ" } });
  expect(ok?.disabled).toBe(true);
  expect(picker.getByRole("alert", { hidden: true }).textContent).toContain("十六进制");
  fireEvent.change(hex, { target: { value: "#0af" } });
  expect(picker.getByDisplayValue("170")).toBeTruthy();
  fireEvent.change(red, { target: { value: "256" } });
  expect(ok?.disabled).toBe(true);
  fireEvent.change(red, { target: { value: "15" } });
  expect(picker.getByDisplayValue("#0FAAFF")).toBeTruthy();
  fireEvent.click(picker.getByText("取消"));
  expect(screen.queryByRole("dialog", { name: "选择颜色" })).toBeNull();
  fireEvent.click(dialog.getByLabelText("修改颜色 紧急"));
  const reopenAfterCancel = within(await screen.findByRole("dialog", { name: "选择颜色" }));
  fireEvent.change(reopenAfterCancel.getByLabelText("HEX 色值"), { target: { value: "#112233" } });
  fireEvent.click(reopenAfterCancel.getByLabelText("关闭选择颜色"));
  expect(screen.queryByRole("dialog", { name: "选择颜色" })).toBeNull();
  fireEvent.click(dialog.getByLabelText("修改颜色 紧急"));
  const reopenAfterClose = within(await screen.findByRole("dialog", { name: "选择颜色" }));
  fireEvent.change(reopenAfterClose.getByLabelText("HEX 色值"), { target: { value: "#0FAAFF" } });
  fireEvent.click(reopenAfterClose.getByText("确定"));
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(dialog.getByText("保存"));
  await waitFor(() => expect(update).toHaveBeenCalledWith("a", { name: "紧急", color: "#0FAAFF" }));
});
