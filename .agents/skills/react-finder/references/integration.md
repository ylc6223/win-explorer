# 基础接入

用目标项目的包管理器安装 `@marimo-team/react-finder` 和 `react-aria-components`。核对版本的 React/React DOM peer 为 >=18；实际要求检查目标版本。消费项目无需采用仓库开发用的 Vite+ 工具链。

## 自包含演示

此示例使用本次组件实例的内存数据；不依赖 demo 私有模块。正式应用将 onOpen 换成打开或预览逻辑。

```tsx
import { Finder, MemoryAdapter } from '@marimo-team/react-finder'
import { useState } from 'react'
import { Input } from 'react-aria-components'

export function FileExplorer() {
  const [adapter] = useState(
    () =>
      new MemoryAdapter({
        seed: { Documents: { 'hello.txt': 'Hello' } },
      }),
  )
  const [error, setError] = useState<string | null>(null)
  return (
    <Finder
      adapter={adapter}
      onError={(e) => setError(e.message)}
      onOpen={(item) => console.log(item.path)}
    >
      <Finder.Toolbar aria-label="文件操作">
        <Finder.Button action="back">后退</Finder.Button>
        <Finder.Button action="up">上一级</Finder.Button>
        <Finder.Button action="newFolder">新建文件夹</Finder.Button>
        <Finder.Button action="rename">重命名</Finder.Button>
      </Finder.Toolbar>
      {error && <p role="alert">{error}</p>}
      <Finder.List
        aria-label="文件"
        renderEmptyState={({ isLoading, error }) =>
          error ? error.message : isLoading ? '加载中…' : '空文件夹'
        }
      >
        {(item) => (
          <Finder.Item item={item} className="finder-row">
            {({ isEditing }) =>
              isEditing ? (
                <Finder.RenameInput>
                  <Input aria-label="新名称" />
                </Finder.RenameInput>
              ) : (
                <span>
                  {item.kind === 'directory' ? '📁' : '📄'} {item.name}
                </span>
              )
            }
          </Finder.Item>
        )}
      </Finder.List>
    </Finder>
  )
}
```

将以下样式放入项目现有 CSS 入口：

```css
.finder-row {
  padding: 8px 12px;
}
.finder-row[data-hovered] {
  background: #f1f5f9;
}
.finder-row[data-selected] {
  background: #dbeafe;
  color: #172554;
}
.finder-row[data-focus-visible] {
  outline: 2px solid #2563eb;
  outline-offset: -2px;
}
.finder-row[data-cut] {
  opacity: 0.5;
}
```

## 迁移细节

- 目录打开由库处理，onOpen 处理文件。Next.js 等项目将交互组件放在客户端边界；Storage 与目录选择器仅在浏览器生命周期内访问。
- Breadcrumb 内用来自 react-aria-components 的 Link，不能遗漏 import。
- 自定义 RenameInput/SearchInput 的输入使用 RAC Input，保留库的交互关联。
- 布尔样式状态按属性存在判断，如 `[data-selected]`，不假定值是 "true"。
- demo 的 DemoWrapper、Icon、seed 和 styles 属于示例私有模块；移植时替换，避免悬空 import。
- demo Tailwind CDN 及颜色 token 不等于库自带样式。普通 CSS 项目无需引入 Tailwind，已有 Tailwind 项目需映射 token。

来源：核对提交的 demo/demos/01-minimal.tsx、02-with-toolbar.tsx、demo/shared/Breadcrumbs.tsx、src/components/FinderRoot.tsx。本接入示例按已核对 API 编写，尚未在任何用户应用中运行。
