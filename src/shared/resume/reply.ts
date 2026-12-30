/** `use` is what they take along: an email, a message, the text of a profile. */
export interface Part {
  kind: 'ul' | 'ol' | 'p' | 'use'
  lines: string[]
  from?: number
}

/** What the assistant says, in its paragraphs, its lists and the words that are meant for somewhere else. */
export function partsOf(text: string): Part[] {
  const parts: Part[] = []
  for (const raw of text.split('\n')) {
    const last = parts.at(-1)
    const use = /^\s*>\s?(.*)$/.exec(raw)
    if (use) {
      if (last?.kind === 'use') last.lines.push(use[1])
      else parts.push({ kind: 'use', lines: [use[1]] })
      continue
    }
    const item = /^\s*(?:([-•*])|(\d{1,2})[.)])\s+(?=\S)/.exec(raw)
    const kind = !item ? 'p' : item[1] ? 'ul' : 'ol'
    const line = (item ? raw.slice(item[0].length) : raw.replace(/^#{1,4}\s+(.+)$/, '**$1**')).trim()
    if (!line) {
      // A list with a blank line between its items is still one list, and so is an email with one between its paragraphs.
      if (last?.kind === 'p') parts.push({ kind: 'p', lines: [] })
      else if (last?.kind === 'use') last.lines.push('')
    } else if (!item && last && (last.kind === 'ul' || last.kind === 'ol') && /^\s{2}/.test(raw)) last.lines.push(`${last.lines.pop()}\n${line}`)
    else if (last?.kind === kind) last.lines.push(line)
    else parts.push({ kind, lines: [line], from: item?.[2] ? Number(item[2]) : undefined })
  }
  return parts.map((x) => (x.kind === 'use' ? { ...x, lines: x.lines.join('\n').trim().split('\n') } : x)).filter((x) => x.lines.join(''))
}
const linesOf = (text: string, use: boolean): string => partsOf(text).flatMap((x) => ((x.kind === 'use') === use ? x.lines : [])).join('\n')
/** All that is meant for somewhere else. */
export const toUse = (text: string): string => linesOf(text, true)
/** What it says to them. */
export const saidBy = (text: string): string => linesOf(text, false)
