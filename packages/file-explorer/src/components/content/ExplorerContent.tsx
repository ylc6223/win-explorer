import { type FileItem, createVisibleItemsSelector, selectDirectory } from "@win-explorer/core";
import { WinButton } from "@win-explorer/ui";
import { useCallback, useMemo } from "react";
import {
  useFinderOpenFile,
  useFinderStore,
  useFinderStoreApi,
  useFinderViewMode,
} from "../../context";
import { DetailsView } from "./DetailsView";
import { LargeIconsView } from "./LargeIconsView";

/**
 * 资源管理器默认的主内容区。
 *
 * 负责读取当前目录数据和视图模式，在加载中、出错、空文件夹和具体文件视图之间切换。
 */
export function ExplorerContent() {
  // 读取当前视图模式（只订阅视图上下文，不和其他状态混在一起）
  const [viewMode] = useFinderViewMode();
  const storeApi = useFinderStoreApi();
  const openFile = useFinderOpenFile();
  // 为当前组件实例创建带缓存的 selector，避免每次渲染都生成新的列表数组
  const selectVisibleItems = useMemo(() => createVisibleItemsSelector(), []);
  // 订阅当前目录的元信息（加载状态、错误等）以及排序和筛选后的文件列表
  const directory = useFinderStore(selectDirectory);
  const items = useFinderStore((state) => selectVisibleItems(state, state.currentPath));

  // 双击目录直接进入，双击普通文件交由宿主 onOpenFile 处理
  const handleActivateItem = useCallback(
    (item: FileItem) => {
      if (item.kind === "directory") {
        void storeApi.getState().navigate(item.path);
        return;
      }
      openFile(item);
    },
    [storeApi, openFile]
  );

  // 加载出错时点击“重试”强制重新拉取当前目录
  const handleRetry = useCallback(() => {
    void storeApi.getState().refresh();
  }, [storeApi]);

  // 加载出错时展示可读错误提示与重试按钮
  if (directory?.error) {
    const errorMessage = directory.error.message.trim() || "无法加载当前目录";
    return (
      <div className="we:flex we:flex-1 we:flex-col we:items-center we:justify-center we:gap-3 we:p-6 we:text-center">
        <p
          role="alert"
          className="we:m-0 we:text-(length:--we-font-body-compact) we:text-we-secondary"
        >
          目录加载失败：{errorMessage}
        </p>
        <WinButton variant="standard" size="sm" onClick={handleRetry}>
          重试
        </WinButton>
      </div>
    );
  }

  // 目录尚未加载完成且暂无缓存数据时显示加载提示；已有旧数据时保留列表避免闪烁
  if (!directory || (directory.status === "loading" && items.length === 0)) {
    return (
      <div className="we:flex we:flex-1 we:items-center we:justify-center we:p-6">
        <output className="we:text-(length:--we-font-body-compact) we:text-we-secondary">
          正在加载...
        </output>
      </div>
    );
  }

  if (viewMode === "large-icons") {
    // 大图标视图无表头，空目录直接在内容区顶部居中提示
    if (items.length === 0) {
      return (
        <div className="we:flex we:flex-1 we:justify-center we:pt-6">
          <output className="we:text-(length:--we-font-body-compact) we:text-we-secondary">
            此文件夹为空。
          </output>
        </div>
      );
    }
    return <LargeIconsView items={items} onActivateItem={handleActivateItem} />;
  }

  // 详细信息视图在空目录时同样交由 DetailsView 渲染，以保留表头并对齐 Windows 11 实测基准
  return <DetailsView items={items} onActivateItem={handleActivateItem} />;
}
