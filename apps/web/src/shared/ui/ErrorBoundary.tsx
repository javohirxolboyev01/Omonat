import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ErrorState } from './feedback';

/** Catches render errors in a subtree so one broken widget never blanks the whole Mini App. */
export class ErrorBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { error: Error | null }> {
  override state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI error', error, info.componentStack);
  }

  override render() {
    if (this.state.error) {
      return this.props.fallback ?? <ErrorState onRetry={() => this.setState({ error: null })} />;
    }
    return this.props.children;
  }
}
