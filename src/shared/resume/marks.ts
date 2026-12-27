import { common } from './diff'
import type { LineFix } from './slips'

/** Something in a text box to put right: a word that is spelled wrong, or a slip in the grammar. */
export interface Mark {
  kind: 'spelling' | 'grammar'
  at: number
  /** What stands there. */
  text: string
  /** What could stand there instead, the likeliest first. */
  instead: string[]
  /** The line it is in, and where in it. */
  line: string
  within: number
}

/** One place in a line, and what should stand there. */
export interface Change {
  at: number
  text: string
  now: string
}

/** With the space behind it. */
const words = (t: string): string[] => t.split(/(?<=\s)/)
const initial = (w: string): string => w.replace(/^[^\p{L}\p{N}]+/u, '').charAt(0).toLowerCase()

/** The places where a line differs from its correction, each by itself. None when most of it is written anew. */
export function changes({ was, now }: Pick<LineFix, 'was' | 'now'>): Change[] {
  const [a, b] = [words(was), words(now)]
  const same = common(a, b, (x, y) => x.trimEnd() === y.trimEnd())
  /** Word numbers in both: from here, up to there. */
  const places: { a: [number, number]; b: [number, number] }[] = []
  const add = (a0: number, a1: number, b0: number, b1: number): void => {
    const last = places.at(-1)
    if (last && last.a[1] > a0) (last.a[1] = a1), (last.b[1] = b1)
    else places.push({ a: [a0, a1], b: [b0, b1] })
  }
  let [i, j] = [0, 0]
  for (const [x, y] of [...same, [a.length, b.length]]) {
    const n = x - i
    if (n && n === y - j && a.slice(i, x).every((w, k) => initial(w) === initial(b[j + k]))) for (let k = 0; k < n; k++) add(i + k, i + k + 1, j + k, j + k + 1)
    // Only put in or only taken out: with the word before, or there is nothing to show it at.
    else if (!n || y === j) (x > i || y > j) && (i ? add(i - 1, x, j - 1, y) : add(i, x + 1, j, y + 1))
    else add(i, x, j, y)
    ;[i, j] = [x + 1, y + 1]
  }
  if (places.length > 3 && places.reduce((n, p) => n + p.a[1] - p.a[0], 0) > a.length * 0.4) return []
  return places.flatMap((p) => {
    const text = a.slice(...p.a).join('').trimEnd()
    const right = b.slice(...p.b).join('').trimEnd()
    return !text || text === right || p.a[1] - p.a[0] > 5 || text.length > 48 ? [] : [{ at: a.slice(0, p.a[0]).join('').length, text, now: right }]
  })
}

/** The line with some of its places put right. */
export const withChanges = (was: string, some: Change[]): string => [...some].sort((x, y) => y.at - x.at).reduce((t, c) => t.slice(0, c.at) + c.now + t.slice(c.at + c.text.length), was)

const escaped = (w: string): string => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Finds them in any text: the words wherever they are, the slips in the very line they were found in. */
export function marker(spelled: ReadonlyMap<string, string[]>, slips: LineFix[]): (text: string) => Mark[] {
  const all = [...spelled.keys()].sort((a, b) => b.length - a.length)
  const wrong = all.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${all.map(escaped).join('|')})(?![\\p{L}\\p{N}])`, 'gu') : null
  const lines = new Map(slips.map((f) => [f.was, changes(f)] as const).filter(([, c]) => c.length))
  if (!wrong && !lines.size) return () => []
  return (text) => {
    const out: Mark[] = []
    let start = 0
    for (const line of text.split('\n')) {
      const here: Mark[] = wrong ? [...line.matchAll(wrong)].map((m) => ({ kind: 'spelling', at: start + m.index, text: m[0], instead: spelled.get(m[0])!, line, within: m.index })) : []
      const typos = here.length
      for (const c of lines.get(line) ?? [])
        if (!here.slice(0, typos).some((m) => m.within < c.at + c.text.length && m.within + m.text.length > c.at)) here.push({ kind: 'grammar', at: start + c.at, text: c.text, instead: [c.now], line, within: c.at })
      out.push(...here.sort((x, y) => x.at - y.at))
      start += line.length + 1
    }
    return out
  }
}
