import { WinButton } from "@win-explorer/ui";
import { Component, type ErrorInfo, type ReactNode } from "react";

export interface ExplorerErrorBoundaryProps {
  /** 渲染出错时通知宿主 */
  onRenderError: (error: unknown) => void;
  children: ReactNode;
}

interface ExplorerErrorBoundaryState {
  hasError: boolean;
  resetKey: number;
}

/** 组件内部渲染出错时只替换组件区域，不把宿主页面一起拖垮 */
export class ExplorerErrorBoundary extends Component<
  ExplorerErrorBoundaryProps,
  ExplorerErrorBoundaryState
> {
  state: ExplorerErrorBoundaryState = { hasError: false, resetKey: 0 };

  static getDerivedStateFromError(): Partial<ExplorerErrorBoundaryState> {
    return { hasError: true };
  }

  componentDidCatch(error: unknown, _info: ErrorInfo) {
    this.props.onRenderError(error);
  }

  private handleReset = () => {
    this.setState((prev) => ({ hasError: false, resetKey: prev.resetKey + 1 }));
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          data-slot="explorer-error-fallback"
          className="we:flex we:h-full we:w-full we:flex-col we:items-center we:justify-center we:gap-3 we:bg-we-content we:p-6 we:text-center we:text-we-primary"
        >
          <p className="we:m-0 we:text-(length:--we-font-body-compact) we:text-we-secondary">
            出现问题，文件管理器无法继续显示。
          </p>
          <WinButton variant="standard" size="sm" onClick={this.handleReset}>
            重新加载
          </WinButton>
        </div>
      );
    }
    return (
      <ExplorerErrorBoundaryContent key={this.state.resetKey}>
        {this.props.children}
      </ExplorerErrorBoundaryContent>
    );
  }
}

function ExplorerErrorBoundaryContent({ children }: { children: ReactNode }) {
  return children;
}
