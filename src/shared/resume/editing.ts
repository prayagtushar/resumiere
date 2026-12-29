/** Text editing helpers for the form's text boxes: formatting marks and pasted lists. */

export interface Edited {
  text: string
  start: number
  end: number
}

/** Wraps the selection in `mark` (`**` or `*`), or removes the marks when they are already there. */
export function toggleMark(text: string, start: number, end: number, mark: '**' | '*'): Edited {
  const n = mark.length
  // Marks hug the words: a double-click on macOS can take the space after them too.
  while (start < end && /\s/.test(text[start])) start++
  while (end > start && /\s/.test(text[end - 1])) end--
  // One star inside a word would only be a star, so the whole word gets it.
  const inWord = (i: number): boolean => /^[\p{L}\p{N}]{2}$/u.test(text.slice(i - 1, i + 1))
  if (mark === '*' && start < end) {
    while (inWord(start)) start--
    while (inWord(end)) end++
  }
  const sel = text.slice(start, end)
  /** How many stars touch the selection, inside or outside it: 1 italic, 2 bold, 3 both. */
  const run = (s: string, from: number, step: 1 | -1): number => {
    let c = 0
    while (s[from + c * step] === '*') c++
    return c
  }
  const has = (stars: number): boolean => (mark === '*' ? stars % 2 === 1 : stars >= 2)
  const outside = Math.min(run(text, start - 1, -1), run(text, end, 1))
  if (has(outside)) return { text: text.slice(0, start - n) + sel + text.slice(end + n), start: start - n, end: end - n }
  const inside = Math.min(run(sel, 0, 1), run(sel, sel.length - 1, -1))
  if (sel.length > 2 * inside && has(inside)) return { text: text.slice(0, start) + sel.slice(n, -n) + text.slice(end), start, end: end - 2 * n }
  return { text: text.slice(0, start) + mark + sel + mark + text.slice(end), start: start + n, end: end + n }
}

const URL_ONLY = /^(https?:\/\/|mailto:|www\.)\S+$/i

export const isUrl = (s: string): boolean => URL_ONLY.test(s.trim())

/** Turns the selection into `[words](url)`. Without a url, the caret lands where it goes. */
export function makeLink(text: string, start: number, end: number, url = ''): Edited {
  const sel = text.slice(start, end)
  const label = sel || 'link text'
  const href = url.trim().replace(/^www\./i, 'https://www.')
  const out = `[${label}](${href || 'https://'})`
  const next = text.slice(0, start) + out + text.slice(end)
  if (!sel) return { text: next, start: start + 1, end: start + 1 + label.length }
  if (href) return { text: next, start: start + out.length, end: start + out.length }
  const at = start + out.length - 1
  return { text: next, start: at, end: at }
}

export const GLYPH = /^\s*(?:[•●○▪◦‣⁃∙·■□◆❖➢➤►▸✓✔⦁\uF0B7\uF0A7\uF0D8]\s*|o\t\s*|(?:[*–—-]|\(?\d{1,2}[.)])\s+)/

/** Splits pasted text into one string per bullet. Lines a PDF or email wrapped are joined back up. */
export function splitBullets(pasted: string): string[] {
  const lines = pasted.replace(/\r\n?/g, '\n').split('\n')
  const marked = lines.some((l) => GLYPH.test(l))
  const out: string[] = []
  let gap = true
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) {
      gap = true
      continue
    }
    const starts = GLYPH.test(raw)
    const continues = out.length > 0 && !starts && !gap && (marked || /^[a-z(&,;]/.test(line))
    const text = starts ? raw.replace(GLYPH, '').trim() : line
    if (continues) out[out.length - 1] += ` ${text}`
    else out.push(text)
    gap = false
  }
  return out
}

/** "Excel, QuickBooks (Online, Desktop)" is two skills. */
export const itemsOf = (list: string): string[] => list.split(/(?:[,;]|\s[|·•](?=\s))\s*(?![^(]*\))/).map((x) => x.trim()).filter(Boolean)
const alike = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase()
/** What a list has between its items: commas, or a sign of its own. */
const signIn = (list: string): string => (list.includes(',') ? ', ' : (list.match(/\s+[|·•]\s+|;\s*/)?.[0] ?? ', '))

export const hasItem = (list: string, item: string): boolean => itemsOf(list).some((x) => alike(x, item))
export function withItem(list: string, item: string): string {
  const has = list.trim().replace(/\s*[,;|·•]$/, '')
  return has ? `${has}${signIn(has)}${item}` : item
}
export const dropItem = (list: string, item: string): string => itemsOf(list).filter((x) => !alike(x, item)).join(signIn(list))
/** A list that begins its items with small letters. */
export const inSmall = (list: string): boolean => itemsOf(list).filter((x) => /^[a-z]/.test(x)).length * 2 > itemsOf(list).length
