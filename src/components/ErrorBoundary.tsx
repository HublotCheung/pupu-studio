/* Hublot_Cheung */
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : String(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Pupu Studio error boundary', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-boundary">
          <div className="error-boundary-card">
            <h2>Pupu Studio · Hublot_Cheung</h2>
            <p>{this.state.message}</p>
            <p className="muted small">
              本项目非商业用途，仅供互相学习交流，侵权必究，欢迎更多软件开发者一起加入开发。
            </p>
            <button className="btn btn-primary btn-sm" onClick={() => window.location.reload()}>
              Reload / 重新加载
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
