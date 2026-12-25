import { Component, type ReactNode } from 'react'

/** The next start opens no file. */
export const SKIP_LAST = 'rb-skip-last'

/** What shows when the app itself fails: without it the window goes blank and can't even be closed.
 *  What was written is in its file by then, or in the copy that the next start offers. */
export class Crash extends Component<{ children: ReactNode }, { error: unknown }> {
  state = { error: null as unknown }
  static getDerivedStateFromError(error: unknown): { error: unknown } {
    return { error: error ?? 'No details' }
  }
  componentDidCatch(): void {
    // Closing asks the page first while something is unsaved, and there is no page left to answer.
    void window.api.setUnsaved(false).catch(() => {})
  }
  render(): ReactNode {
    const { error } = this.state
    if (error === null) return this.props.children
    const details = error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ''}` : String(error)
    const again = (empty: boolean): void => {
      if (empty) localStorage.setItem(SKIP_LAST, '1')
      location.reload()
    }
    return (
      <div role="alert" data-tauri-drag-region className="flex h-screen flex-col items-center justify-center gap-3 bg-bg px-8 text-center text-fg">
        <h1 className="text-lg font-semibold">Something went wrong</h1>
        <p className="max-w-md text-[13px] text-fg-muted">Résumière ran into a problem and had to stop. What you wrote is kept, up to the last second or two.</p>
        <div className="mt-2 flex gap-2">
          <button className="btn btn-primary" autoFocus onClick={() => again(false)}>
            Open again
          </button>
          <button className="btn btn-outline" onClick={() => again(true)}>
            Open without the last file
          </button>
        </div>
        <details className="mt-3 max-w-xl text-[12px] text-fg-faint">
          <summary className="cursor-pointer">Details</summary>
          <pre className="mt-2 max-h-48 overflow-auto rounded-lg border border-line bg-surface p-3 text-left text-[11px] whitespace-pre-wrap select-text">{details}</pre>
        </details>
      </div>
    )
  }
}
