import type { PageSetup } from './types'

type Fit = PageSetup['fit']

/** What the one-page fitter remembers between compiles. */
export interface FitRun {
  content: string
  /** A looser step that was tried for this content and spilled onto page 2. */
  failedAt: number | null
  /** The current compile is a trial of one step looser. */
  probing: boolean
}

export const freshFitRun = (): FitRun => ({ content: '', failedAt: null, probing: false })

export type FitAction = { set: Fit } | { done: 'fits' | 'too-long' }

/**
 * One decision per compile, for "keep on one page": tighten while it spills,
 * try one step looser while it fits, and step back (without retrying until the
 * content changes) when looser spills. Mutates `run`.
 */
export function nextFit(run: FitRun, content: string, fit: Fit, pages: number): FitAction {
  if (content !== run.content) {
    run.content = content
    run.failedAt = null
  }
  if (pages > 1) {
    if (run.probing) {
      run.probing = false
      run.failedAt = fit
      return { set: Math.min(3, fit + 1) as Fit }
    }
    return fit < 3 ? { set: (fit + 1) as Fit } : { done: 'too-long' }
  }
  run.probing = false
  if (fit > 0 && run.failedAt !== fit - 1) {
    run.probing = true
    return { set: (fit - 1) as Fit }
  }
  return { done: 'fits' }
}
