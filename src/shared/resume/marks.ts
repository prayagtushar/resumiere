import type { LineFix } from './slips'

/** Something in a text box to put right: a word that is spelled wrong, or a slip in the grammar. */
export interface Mark {
  kind: 'spelling' | 'grammar'
  at: number
  /** What stands there. */
  text: string
  /** What could stand there instead, the likeliest first. */
  instead: string[]
  /** The line it is in, for a slip that is only one in this line. */
  line: string
}

/** The words that change from a line to its correction, or null when that is most of the line. */
export function changed({ was, now }: Pick<LineFix, 'was' | 'now'>): { at: number; text: string; now: string } | null {
  const [a, b] = [was.split(/(?<=\s)/), now.split(/(?<=\s)/)]
  let from = 0
  while (from < a.length && from < b.length && a[from] === b[from]) from++
  let end = 0
  while (end < a.length - from && end < b.length - from && a[a.length - 1 - end] === b[b.length - 1 - end]) end++
  // Only put in or only taken out: with the word before, or there is nothing to show it at.
  if (from && (a.length - end === from || b.length - end === from)) from--
  const text = a.slice(from, a.length - end).join('').trimEnd()
  const right = b.slice(from, b.length - end).join('').trimEnd()
  if (!text || text === right || text.split(/\s+/).length > 5 || text.length > 48) return null
  return { at: a.slice(0, from).join('').length, text, now: right }
}

const escaped = (w: string): string => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Finds them in any text: the words wherever they are, the slips in the very line they were found in. */
export function marker(words: ReadonlyMap<string, string[]>, slips: LineFix[]): (text: string) => Mark[] {
  const all = [...words.keys()].sort((a, b) => b.length - a.length)
  const wrong = all.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${all.map(escaped).join('|')})(?![\\p{L}\\p{N}])`, 'gu') : null
  const lines = new Map(slips.flatMap((f) => {
    const what = changed(f)
    return what ? [[f.was, what] as const] : []
  }))
  if (!wrong && !lines.size) return () => []
  return (text) => {
    const out: Mark[] = []
    let start = 0
    for (const line of text.split('\n')) {
      if (wrong) for (const m of line.matchAll(wrong)) out.push({ kind: 'spelling', at: start + m.index, text: m[0], instead: words.get(m[0])!, line })
      const slip = lines.get(line)
      const over = slip && out.some((m) => m.at < start + slip.at + slip.text.length && m.at + m.text.length > start + slip.at)
      if (slip && !over) out.push({ kind: 'grammar', at: start + slip.at, text: slip.text, instead: [slip.now], line })
      start += line.length + 1
    }
    return out.sort((a, b) => a.at - b.at)
  }
}
