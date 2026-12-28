export type EditResult = 'applied' | 'missing' | 'ambiguous'

const count = (hay: string, needle: string): number => hay.split(needle).length - 1

export function applyTextEdit(text: string, find: string, replace: string): { result: EditResult; text: string } {
  const f = find.trim()
  const n = f ? count(text, f) : 0
  if (n !== 1) return { result: n ? 'ambiguous' : 'missing', text }
  return { result: 'applied', text: text.replace(f, () => replace) }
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
