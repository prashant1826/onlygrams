import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Something went wrong.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App error boundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh flex items-center justify-center p-6 bg-[var(--px-surface)] text-[var(--px-on-surface)]">
          <div className="max-w-md w-full rounded-[28px] bg-[var(--px-surface-container)] p-6 space-y-4 text-center">
            <h1 className="font-display text-xl font-bold">Something went wrong</h1>
            <p className="text-sm text-[var(--px-on-surface-variant)] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="m3-press min-h-[44px] px-6 rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-sm font-semibold"
            >
              Reload app
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
