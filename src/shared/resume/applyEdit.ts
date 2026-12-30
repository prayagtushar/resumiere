export type EditResult = 'applied' | 'missing' | 'ambiguous'

const count = (hay: string, needle: string): number => hay.split(needle).length - 1

export function applyTextEdit(text: string, find: string, replace: string): { result: EditResult; text: string } {
  const f = find.trim()
  const n = f ? count(text, f) : 0
  if (n !== 1) return { result: n ? 'ambiguous' : 'missing', text }
  return { result: 'applied', text: text.replace(f, () => replace) }
}

const ONES = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')
const BIG: Record<string, number> = { dozen: 12, hundred: 1e2, thousand: 1e3, million: 1e6, billion: 1e9 }
const COUNT = `(?:(${TENS.join('|')})(?:[- ](${ONES.slice(0, 9).join('|')}))?|(${ONES.join('|')}))`
const IN_WORDS = new RegExp(`\\b(?:(?:${COUNT}|an?)[- ](${Object.keys(BIG).join('|')})|${COUNT})\\b`, 'gi')
/** "twelve", "twenty-five", "a dozen", "two hundred", with what each comes to. */
const spelledOut = (t: string): { text: string; is: number }[] =>
  [...t.matchAll(IN_WORDS)].map(([text, ...g]) => {
    const [ten, one, unit] = g.slice(g[3] ? 0 : 4).map((w) => w?.toLowerCase())
    const n = ten ? (TENS.indexOf(ten) + 2) * 10 + (one ? ONES.indexOf(one) + 1 : 0) : unit ? ONES.indexOf(unit) + 1 : 1
    return { text, is: n * (g[3] ? BIG[g[3].toLowerCase()] : 1) }
  })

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
  const had = new Set([...nums(before).flatMap((n) => [value(n), n.replace(/[^\d.]/g, '')]), ...spelledOut(before).map((n) => String(n.is))])
  return [
    ...new Set([
      ...nums(after).filter((n) => !had.has(value(n)) && !had.has(n.replace(/[^\d.]/g, ''))),
      // Up to ten, a word is mostly how people talk: "the two things you ask for".
      ...spelledOut(after).filter((n) => n.is > 10 && !had.has(String(n.is))).map((n) => n.text)
    ])
  ]
}

/** How many years lie between any two in a resume, and up to now. */
export function spansOf(resume: string, now = new Date()): Set<number> {
  const years = [...new Set([...(resume.match(/\b(?:19|20)\d\d\b/g) ?? []).map(Number), now.getFullYear()])]
  return new Set(years.flatMap((a) => years.flatMap((b) => (b > a ? [b - a, b - a - 1] : []))))
}
const YEARS = String.raw`(?<![\w.,-])(\d{1,2}|(?:[a-z]+ty-)?[a-z]+)\+?[ -]+(?:years?|yrs)\b`
const WANTED = String.raw`\b(?:you(?:['’]re| are)?|(?:the|your|this) (?:post|ad|job|role|position))\b[^,;.\n]{0,20}\b(?:ask|want|need|requir|look|seek|mention|list)\w*`
const AS_WANTED = new RegExp(`${WANTED}[^,;.\\n]{0,40}?${YEARS}|${YEARS}[^,;.\\n]{0,40}?${WANTED}`, 'gi')
/** "5 years of experience" where neither the resume nor the person says so, and the dates don't come to it. A job post is
 *  no proof of that, for it is the employer who wants them. "The 5 years you ask for" claims nothing. */
export const newYears = (known: string, text: string, now = new Date()): string[] => [
  ...new Set(
    [...text.replace(AS_WANTED, ' ').matchAll(new RegExp(YEARS, 'gi'))]
      .map((m) => ({ said: m[1], is: Number(m[1]) || (spelledOut(m[1])[0]?.is ?? 0) }))
      // "Within one year", "the first two years".
      .filter(({ said, is }) => is > (/\d/.test(said) ? 0 : 2) && newNumbers(known, `${is}`).length > 0 && !spansOf(known, now).has(is))
      .map((y) => y.said)
  )
]
