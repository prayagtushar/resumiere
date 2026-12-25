import type { ResumeDoc } from './types'

export type EditResult = 'applied' | 'missing' | 'ambiguous'

const count = (hay: string, needle: string): number => hay.split(needle).length - 1
/** What the file is made of, not what the resume says: "list" and "side" here are no text of yours. */
const NOT_TEXT = new Set(['id', 'kind', 'column'])
const plain = (x: string): string => x.replace(/\*\*|\*|__/g, '').trim()

export function applyTextEdit(text: string, find: string, replace: string): { result: EditResult; text: string } {
  const f = find.trim()
  const n = f ? count(text, f) : 0
  if (n !== 1) return { result: n ? 'ambiguous' : 'missing', text }
  return { result: 'applied', text: text.replace(f, () => replace) }
}

export function applyResumeEdit(resume: ResumeDoc, find: string, replace: string): { result: EditResult; resume: ResumeDoc } {
  const f = find.trim()
  if (!f) return { result: 'missing', resume }
  const next = structuredClone(resume)
  const hits: { o: Record<string, unknown>; k: string; whole: boolean }[] = []
  let total = 0
  const walk = (o: Record<string, unknown>): void => {
    for (const k of Object.keys(o)) {
      const v = o[k]
      if (typeof v === 'string' && !NOT_TEXT.has(k)) {
        const n = count(v, f)
        if (n) {
          total += n
          hits.push({ o, k, whole: false })
        } else if (plain(v) && plain(v) === plain(f)) {
          total++
          hits.push({ o, k, whole: true })
        }
      } else if (v && typeof v === 'object') walk(v as Record<string, unknown>)
    }
  }
  walk(next.data as unknown as Record<string, unknown>)
  if (total !== 1) return { result: total ? 'ambiguous' : 'missing', resume }
  const h = hits[0]
  h.o[h.k] = h.whole ? replace : (h.o[h.k] as string).replace(f, () => replace)
  return { result: 'applied', resume: next }
}

/** Figures in an AI rewrite that were not in the original (“40%”, “$2M”, “3x”).
 *  The prompts forbid inventing numbers; this catches it when a model does anyway. */
export function newNumbers(before: string, after: string): string[] {
  const nums = (t: string): string[] => t.match(/[$€£]?\d[\d,.]*\s?(?:%|[kKmMbB]\b|x\b|×)?/g)?.map((n) => n.trim().replace(/[,.]$/, '')) ?? []
  // Compare amounts, not spellings: “$1.2M” is “$1,200,000”, “120k” is “120,000”.
  const scale: Record<string, number> = { k: 1e3, m: 1e6, b: 1e9 }
  const value = (n: string): string => {
    const v = Number(n.replace(/[^\d.]/g, '').replace(/\.$/, '')) * (scale[n.slice(-1).toLowerCase()] ?? 1)
    return Number.isFinite(v) ? String(Math.round(v * 1000) / 1000) : n
  }
  const had = new Set(nums(before).flatMap((n) => [value(n), n.replace(/[^\d.]/g, '')]))
  return [...new Set(nums(after).filter((n) => !had.has(value(n)) && !had.has(n.replace(/[^\d.]/g, ''))))]
}
