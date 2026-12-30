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

/** The owner has said yes to this text, or has written it here. */
export async function trustTex(path: string, text: string): Promise<void> {
  const print = await printOf(text)
  if (!print) return
  try {
    const now = { ...all() }
    delete now[path]
    now[path] = print
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries(now).slice(-500))))
  } catch {
    // Without a place to keep it, the question comes again.
  }
}

/** A line of someone else's text made safe to show: what can't be seen, or turns the reading order, is spelled out. */
export const plainLine = (l: string): string =>
  l.replace(/\t/g, ' ').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, (c) => `<U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}>`).trim()

/** What a change did to LaTeX, shown to its owner as it is: the lines that came and the lines that went, in
 *  their order, so a line that moved shows as both. It makes no promise about what they do. Taking a line out can
 *  wake up what stood behind it, so those show too. Lines with a command in them come before plain words when
 *  there are too many to show, and what is left out is said. */
export const addedTo = (before: string, after: string): string => {
  const lines = (tex: string): string[] => tex.replace(/\r\n?/g, '\n').split('\n')
  let [was, now] = [lines(before), lines(after)]
  if (was.join('\n') === now.join('\n')) return 'Only the ends of lines changed.'
  let head = 0
  while (head < was.length && head < now.length && was[head] === now[head]) head++
  let tail = 0
  while (tail < was.length - head && tail < now.length - head && was[was.length - 1 - tail] === now[now.length - 1 - tail]) tail++
  ;[was, now] = [was.slice(head, was.length - tail), now.slice(head, now.length - tail)]
  // Past this size the lines in between are all shown as changed, which says more, never less.
  const kept = was.length * now.length <= 4_000_000 ? common(was, now, (x, y) => x === y) : []
  const [stayA, stayB] = [new Set(kept.map(([i]) => i)), new Set(kept.map(([, j]) => j))]
  const show = (ls: string[]): string => {
    const all = ls.map(plainLine)
    const first = all.filter((l) => /[\\^%{}$&#~]/.test(l)).slice(0, 30)
    const plain = all.filter((l) => !/[\\^%{}$&#~]/.test(l)).slice(0, 8)
    const shown = all.filter((l) => first.includes(l) || plain.includes(l))
    const cut = shown.map((l) => (l.length > 400 ? `${l.slice(0, 400)}… (${l.length - 400} more characters of this line are not shown)` : l || '(an empty line)'))
    const left = all.length - shown.length
    return cut.map((l) => `  ${l}`).join('\n') + (left > 0 ? `\n  … ${left} more ${left === 1 ? 'line is' : 'lines are'} not shown here.` : '')
  }
  const [came, went] = [now.filter((_, j) => !stayB.has(j)), was.filter((_, i) => !stayA.has(i))]
  return [came.length ? `New or changed lines:\n${show(came)}` : '', went.length ? `Lines as they were before:\n${show(went)}` : ''].filter(Boolean).join('\n\n')
}
