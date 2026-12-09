import { describe, expect, it } from 'vitest'
import { freshFitRun, nextFit } from '../src/shared/resume/fit'

/** Simulates compiles: `pagesAt(fit)` says how many pages the resume takes at each step. */
function settle(start: 0 | 1 | 2 | 3, pagesAt: (fit: number) => number, run = freshFitRun(), content = 'a') {
  let fit = start
  const seen: number[] = [fit]
  for (let i = 0; i < 12; i++) {
    const a = nextFit(run, content, fit, pagesAt(fit))
    if ('done' in a) return { fit, done: a.done, seen, run }
    fit = a.set
    seen.push(fit)
  }
  throw new Error(`never settled: ${seen.join(' → ')}`)
}

describe('keep on one page', () => {
  it('tightens until it fits', () => {
    expect(settle(0, (f) => (f >= 2 ? 1 : 2))).toMatchObject({ fit: 2, done: 'fits' })
  })
  it('loosens all the way back when there is room again', () => {
    expect(settle(3, () => 1)).toMatchObject({ fit: 0, done: 'fits', seen: [3, 2, 1, 0] })
  })
  it('loosens only as far as still fits, then stops without flip-flopping', () => {
    const r = settle(3, (f) => (f >= 1 ? 1 : 2))
    expect(r).toMatchObject({ fit: 1, done: 'fits' })
    expect(r.seen).toEqual([3, 2, 1, 0, 1])
    // A later compile of the same content doesn't retry the step that failed.
    expect(nextFit(r.run, 'a', 1, 1)).toEqual({ done: 'fits' })
  })
  it('retries looser once the content changes', () => {
    const r = settle(3, (f) => (f >= 1 ? 1 : 2))
    expect(nextFit(r.run, 'shorter', 1, 1)).toEqual({ set: 0 })
  })
  it('reports when even the tightest step is too long', () => {
    expect(settle(0, () => 2)).toMatchObject({ fit: 3, done: 'too-long' })
  })
  it('tightens again when content grows while at the template default', () => {
    const run = freshFitRun()
    expect(nextFit(run, 'x', 0, 1)).toEqual({ done: 'fits' })
    expect(nextFit(run, 'x longer', 0, 2)).toEqual({ set: 1 })
  })
})
