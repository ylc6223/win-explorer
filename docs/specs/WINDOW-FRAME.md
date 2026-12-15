# 窗口移动与拉伸

`@win-explorer/ui` 的 `WinWindowFrame` 默认只提供窗口外观和标题栏。需要调整大小时，给它传入 `onResizePointerDown`。最大化时设置 `maximized`，窗口会隐藏四边和四角的感应区。

## 如何接入

宿主保存普通窗口的 `WindowRect`，其中 `x`、`y` 相对于桌面左上角，`width`、`height` 包含窗口边框，单位均为 CSS 像素。桌面需为窗口提供定位参照。

1. 把普通窗口的 `rect`、桌面可用尺寸 `bounds`、最小尺寸 `minWidth` 和 `minHeight` 传给 `useWindowResize`。最大化时同时设置 `disabled`。
2. 将返回的 `onResizePointerDown` 传给 `WinWindowFrame`。感应区仅响应主指针的主键，方向分别为 `n`、`s`、`e`、`w`、`ne`、`nw`、`se`、`sw`。
3. 拉伸过程中用 `resizeRect ?? rect` 渲染普通窗口。松手且尺寸有变化时，`onResizeEnd(nextRect)` 负责通知宿主保存。按 Esc、失焦、指针取消、桌面尺寸改变或禁用时会丢弃预览，原来的位置和大小保持不变。
4. 标题栏移动沿用 `useWindowDrag`。将同一份位置传给 `position`，在 `onPositionChange` 中更新坐标。若已用 `left` 和 `top` 定位，不要再叠加 `dragStyle` 的平移。

## Playground 的尺寸约定

普通窗口初始居中，最大为 1280 × 800 px。手动拉伸可超过初始尺寸，最小为 500 × 320 px。如果桌面更小，优先使用桌面可用尺寸。拉伸感应区宽 5 px，四角为 10 × 10 px。

宿主变窄时会暂时限制显示尺寸。重新拉宽后，未被用户重新调整的窗口会恢复。如果在小桌面上调整了窗口大小，桌面恢复后会重新应用最小宽高。最大化不覆盖普通窗口的位置和大小。刷新页面后回到初始状态。

可参考 [演示页窗口状态](../../apps/playground/src/pages/useExplorerWindow.ts) 和 [窗口接入示例](../../apps/playground/src/pages/ExplorerPage.tsx)。
