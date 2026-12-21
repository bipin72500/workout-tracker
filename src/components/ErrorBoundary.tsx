import { Component, type ErrorInfo, type ReactNode } from 'react'

interface ErrorBoundaryProps {
  children: ReactNode
  label?: string
  compact?: boolean
}

interface ErrorBoundaryState {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected display error.',
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[IronLog ErrorBoundary${this.props.label ? `: ${this.props.label}` : ''}]`, error, info)
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' })
  }

  render() {
    if (this.state.hasError) {
      if (this.props.compact) {
        return (
          <div
            className="rounded-2xl border p-4 text-center"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
            role="alert"
          >
            <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              {this.props.label ? `${this.props.label} couldn't load` : 'This section couldn’t load'}
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              Your saved data is safe. Tap below to reload this section.
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="mt-3 min-h-[40px] rounded-xl border px-4 text-xs font-medium"
              style={{
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
                backgroundColor: 'var(--bg-surface-elevated)',
              }}
            >
              Reload Section
            </button>
          </div>
        )
      }

      return (
        <main
          className="flex min-h-dvh items-center justify-center p-6"
          style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
        >
          <div
            className="w-full max-w-sm space-y-3 rounded-2xl border p-6 text-center"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
            role="alert"
          >
            <h1 className="text-lg font-semibold">Something went wrong</h1>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Your cloud data is completely safe. Tap below to reopen IronLog cleanly.
            </p>
            <div className="flex justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="min-h-[44px] rounded-xl border px-4 text-xs font-medium"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[44px] rounded-xl px-4 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--accent-emerald)' }}
              >
                Reload App
              </button>
            </div>
          </div>
        </main>
      )
    }

    return this.props.children
  }
}
