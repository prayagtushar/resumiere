import type { PageSetup } from './types'

type Fit = PageSetup['fit']

/**
 * The loosest fit step at which the resume is one page, found with trial
 * compiles (`pagesAt`) instead of the visible preview, so the preview only ever
 * shows the answer. Starts from the current step to keep it to one or two
 * compiles. Returns null if a trial couldn't compile (or was superseded).
 */
export async function findFit(current: Fit, pagesAt: (fit: Fit) => Promise<number | null>): Promise<{ fit: Fit; fits: boolean } | null> {
  let fit = current
  const here = await pagesAt(fit)
  if (here === null) return null
  if (here > 1) {
    while (fit < 3) {
      fit = (fit + 1) as Fit
      const p = await pagesAt(fit)
      if (p === null) return null
      if (p <= 1) return { fit, fits: true }
    }
    return { fit: 3, fits: false }
  }
  while (fit > 0) {
    const p = await pagesAt((fit - 1) as Fit)
    if (p === null) return null
    if (p > 1) break
    fit = (fit - 1) as Fit
  }
  return { fit, fits: true }
}
