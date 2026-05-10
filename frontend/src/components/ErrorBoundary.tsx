import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  err: Error | null;
}

/**
 * Top-level error boundary. Without this, any render error inside a
 * lazy-loaded page (Recharts crashing on unexpected data, a component
 * dereferencing `undefined.something`, a hook order violation) blanks the
 * whole app to a white screen with no signal to the user. The boundary
 * catches the crash, shows a recoverable retry surface, and keeps the
 * shell mounted so navigation still works.
 *
 * Class component — React only honours `componentDidCatch` on classes.
 * Wire a real error tracker (Sentry/Bugsnag) inside componentDidCatch
 * for production telemetry; the console fallback is fine for a portfolio
 * deployment.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { err: null };

  static getDerivedStateFromError(err: Error): State {
    return { err };
  }

  componentDidCatch(err: Error, info: { componentStack: string }) {
    // eslint-disable-next-line no-console
    console.error('UI crash', err, info.componentStack);
  }

  render() {
    if (this.state.err) {
      return (
        <div className="flex min-h-screen items-center justify-center p-6">
          <div className="max-w-md space-y-3 rounded-md border bg-card p-6 text-sm">
            <h1 className="text-lg font-semibold">Something broke.</h1>
            <p className="text-muted-foreground">
              The page hit an unexpected error. Refreshing usually clears it; if it keeps
              happening, please get in touch.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ err: null });
                window.location.reload();
              }}
              className="inline-flex h-9 items-center rounded-md border bg-secondary px-3 text-sm font-medium text-secondary-foreground hover:bg-secondary/80"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
