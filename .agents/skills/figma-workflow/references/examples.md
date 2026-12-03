# 中文使用示例

## 1. 设计稿实现 React

```text
$figma-workflow
将这个 Figma Frame 实现到当前 React 项目：[Figma 具体节点链接]
先检查项目实际技术栈、主题、组件和 Code Connect；按 figma-design-to-code 的规则读取高保真设计上下文与截图。
尽量复用现有组件，不改无关逻辑。完成后运行可用检查并汇报视觉差异。
```

## 2. 只读分析 Figma

```text
$figma-workflow
只读分析这个 Frame：[Figma 具体节点链接]
说明主要图层树、尺寸、Auto Layout、变量、组件实例、样式和资源，并给出截图核对结果。不要修改文件。
```

## 3. 在 Figma 创建新的弹窗

```text
$figma-workflow
在该 Figma 文件中创建可编辑的公告弹窗：[Figma 文件链接]
先检查已有设计系统与页面组件。优先复用变量、组件实例和 Auto Layout，完成后返回节点 ID 与截图；不要删除其他节点。
```

## 4. 创建组件变量

```text
$figma-workflow
在该 Figma 文件中创建带 Default/Hover/Disabled 变体的 Button 组件：[Figma 文件链接]
使用 figma-use 与 figma-generate-library 约束，先查已有组件和 token，仅补缺失部分，验证属性和变量绑定。
```
