# MCP 工具路由

不同客户端暴露的名称和能力可能不一致。以当前连接的工具清单为准，不凭名字推断工具一定存在。

| 目的                   | 优先选择                                     | 额外条件                                                            |
| ---------------------- | -------------------------------------------- | ------------------------------------------------------------------- |
| 从 Figma 实现代码      | `get_design_context`                         | 调用前读取 `figma-design-to-code`；先获取截图、资源与层级           |
| 快速了解图层层级与尺寸 | `get_metadata`                               | 仅适用工具支持的文件类型；可能只返回结构而非样式                    |
| 视觉核对               | `get_screenshot`                             | 必须使用真实、已知 node ID                                          |
| 设计变量               | `get_variable_defs`                          | 针对节点变量；不代表全库资产清单                                    |
| 发现库                 | `get_libraries` → `search_design_system`     | 专业工作流需要复用库时按其最新发现顺序执行                          |
| 画布写入/程序化读取    | `use_figma`                                  | 必须预先加载 `figma-use`；脚本返回 IDs，按专业 Skill 限制页面切换   |
| 从运行页面生成设计参考 | `generate_figma_design`                      | 仅在工具支持时使用，遵循 `figma-generate-design` 对可编辑交付的要求 |
| 新建文件               | `create_new_file`                            | 优先加载 `figma-create-new-file` 并检查套餐、权限                   |
| 资源下载               | `download_assets` 或设计上下文返回的资源 URL | 优先遵守专业 Skill 的具体资源规则                                   |

注意：`get_design_context` 并不意味着直接可部署的业务代码；`get_metadata` 不是完整样式检查；`use_figma` 不是无条件支持所有 Figma 文件类型。
