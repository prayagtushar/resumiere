import { describe, expect, it } from 'vitest'
import { findFit } from '../src/shared/resume/fit'

const pages = (fn: (f: number) => number) => {
  const tried: number[] = []
  return { tried, at: async (f: number) => (tried.push(f), fn(f)) }
}

describe('keep on one page', () => {
  it('tightens until it fits', async () => {
    const p = pages((f) => (f >= 2 ? 1 : 2))
    expect(await findFit(0, p.at)).toEqual({ fit: 2, fits: true })
  })
  it('loosens all the way back when there is room', async () => {
    expect(await findFit(3, pages(() => 1).at)).toEqual({ fit: 0, fits: true })
  })
  it('loosens only as far as still fits', async () => {
    const p = pages((f) => (f >= 1 ? 1 : 2))
    expect(await findFit(3, p.at)).toEqual({ fit: 1, fits: true })
    expect(p.tried).toEqual([3, 2, 1, 0])
  })
  it('is stable: same content gives the same answer from its own result', async () => {
    const fn = (f: number) => (f >= 2 ? 1 : 2)
    const first = await findFit(0, pages(fn).at)
    const again = await findFit(first!.fit, pages(fn).at)
    expect(again).toEqual(first)
  })
  it('checks only one step when nothing changed', async () => {
    const p = pages((f) => (f >= 2 ? 1 : 2))
    await findFit(2, p.at)
    expect(p.tried).toEqual([2, 1])
  })
  it('reports when even the tightest step is too long', async () => {
    expect(await findFit(0, pages(() => 2).at)).toEqual({ fit: 3, fits: false })
  })
  it('gives up quietly when a trial compile fails', async () => {
    expect(await findFit(1, async () => null)).toBeNull()
  })
})
