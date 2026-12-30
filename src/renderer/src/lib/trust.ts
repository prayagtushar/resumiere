import { common } from '../../../shared/resume/diff'
import { WIN } from './platform'

/** On a Mac the LaTeX engine is shut in, and can read nothing but its own files. Windows has no such thing for
 *  it, so there LaTeX that came from somewhere else is drawn only after its owner has said so. The yes is for
 *  the text as it was then: a file that was changed behind the app's back is asked about again. The resumes
 *  made in the form are the app's own LaTeX and need no asking. */
const KEY = 'rb-trusted-tex'

const all = (): Record<string, string> => {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return kept && typeof kept === 'object' && !Array.isArray(kept) ? (kept as Record<string, string>) : {}
  } catch {
    return {}
  }
}

/** A name for a text that no other text has. Null where the web view can't make one: then nothing is trusted. */
export async function printOf(text: string): Promise<string | null> {
  try {
    const sum = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
    return [...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, '0')).join('')
  } catch {
    return null
  }
}

/** Whether this text, in this file, was said yes to before. */
export async function texTrusted(path: string | null | undefined, text: string, win = WIN): Promise<boolean> {
  if (!win) return true
  if (!path) return false
  const print = await printOf(text)
  return print !== null && all()[path] === print
}

const DOUBT = 'rb-changed-tex'
const doubts = (): Record<string, string> => {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(DOUBT) ?? '{}')
    return kept && typeof kept === 'object' && !Array.isArray(kept) ? (kept as Record<string, string>) : {}
  } catch {
    return {}
  }
}
/** Someone other than its owner put this text into LaTeX, and no yes has come for it. Kept by the text itself and
 *  not by where it lies, so it holds through a close, a rename and a copy under another name. */
export async function doubt(text: string, who: string): Promise<void> {
  const print = await printOf(text)
  if (print) mark(print, who)
}
const mark = (key: string, who: string): void => {
  try {
    const now = doubts()
    delete now[key]
    localStorage.setItem(DOUBT, JSON.stringify(Object.fromEntries(Object.entries({ ...now, [key]: who }).slice(-1000))))
  } catch {
    // Then the plain question is asked.
  }
}
/** The same for the file it lies in, set down at once with the change, before any text can be told apart. */
export const doubtAt = (path: string, who: string): void => mark(`at ${path}`, who)
/** Who put it there, if no yes has come for it. */
export async function doubted(path: string | null | undefined, text: string): Promise<string | null> {
  const print = await printOf(text)
  const now = doubts()
  const who = (path ? now[`at ${path}`] : null) ?? (print ? now[print] : null)
  return typeof who === 'string' ? who.slice(0, 80) : null
}
const sure = (path: string, print: string): void => {
  try {
    const now = doubts()
    if (!(print in now) && !(`at ${path}` in now)) return
    delete now[print]
    delete now[`at ${path}`]
    localStorage.setItem(DOUBT, JSON.stringify(now))
  } catch {
    // Nothing was kept.
  }
}

/** The owner has said yes to this text, or has written it here. */
export async function trustTex(path: string, text: string): Promise<void> {
  const print = await printOf(text)
  if (!print) return
  try {
    const now = { ...all() }
    delete now[path]
    now[path] = print
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries(now).slice(-500))))
    sure(path, print)
  } catch {
    // Without a place to keep it, the question comes again.
  }
}

/** A line of someone else's text made safe to show: what can't be seen, or turns the reading order, is spelled out. */
export const plainLine = (l: string): string =>
  l.replace(/\t/g, ' ').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, (c) => `<U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}>`).trim()

/** What a change did to LaTeX, shown to its owner as it is and all of it: the lines that came and the lines that
 *  went, in their order, so a line that moved shows as both. It makes no promise about what they do. Taking a line
 *  out can wake up what stood behind it, so those show too. A question box doesn't scroll, so the change comes in
 *  parts of a few rows each, a long line over several rows, and a run of the same line as one row with its count.
 *  Null when it is more than anyone would read through: then nothing is asked, and nothing drawn. */
export const changeParts = (before: string, after: string, rows = 12, wide = 240, most = 40): string[] | null => {
  const lines = (tex: string): string[] => tex.replace(/\r\n?/g, '\n').split('\n')
  let [was, now] = [lines(before), lines(after)]
  if (was.join('\n') === now.join('\n')) return ['Only the ends of lines changed.']
  let head = 0
  while (head < was.length && head < now.length && was[head] === now[head]) head++
  let tail = 0
  while (tail < was.length - head && tail < now.length - head && was[was.length - 1 - tail] === now[now.length - 1 - tail]) tail++
  ;[was, now] = [was.slice(head, was.length - tail), now.slice(head, now.length - tail)]
  // Past this size the lines in between all count as changed, which says more, never less.
  const kept = was.length * now.length <= 1_000_000 ? common(was, now, (x, y) => x === y) : []
  const [stayA, stayB] = [new Set(kept.map(([i]) => i)), new Set(kept.map(([, j]) => j))]
  const out: string[] = []
  const put = (title: string, ls: string[]): boolean => {
    if (!ls.length) return true
    out.push(title)
    for (let i = 0; i < ls.length; ) {
      let n = 1
      while (i + n < ls.length && ls[i + n] === ls[i]) n++
      const l = plainLine(ls[i]) || '(an empty line)'
      const times = n > 1 ? `  (${n} times)` : ''
      for (let at = 0; at < l.length; at += wide) out.push(`${at ? '    ↳ ' : '  '}${l.slice(at, at + wide)}${at + wide >= l.length ? times : ''}`)
      i += n
      if (out.length > rows * most) return false
    }
    return true
  }
  if (!put('New or changed lines:', now.filter((_, j) => !stayB.has(j))) || !put('Lines as they were before:', was.filter((_, i) => !stayA.has(i)))) return null
  const parts: string[] = []
  for (let i = 0; i < out.length; i += rows) parts.push(out.slice(i, i + rows).join('\n'))
  return parts
}
