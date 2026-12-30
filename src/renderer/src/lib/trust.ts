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

/** What a change did to LaTeX, shown to its owner as it is: the lines that came and the lines that went.
 *  It makes no promise about what they do. Taking a line out can wake up what stood behind it, so those show too. */
export const addedTo = (before: string, after: string): string => {
  const lines = (tex: string): string[] => tex.replace(/\r\n?/g, '\n').split('\n')
  const less = (from: string[], other: string[]): string[] => {
    const have = new Map<string, number>()
    for (const l of other) have.set(l, (have.get(l) ?? 0) + 1)
    return from.filter((l) => {
      const n = have.get(l) ?? 0
      if (n) have.set(l, n - 1)
      return !n
    })
  }
  const show = (ls: string[]): string =>
    ls
      .slice(0, 8)
      .map((l) => `  ${l.trim().length > 160 ? `${l.trim().slice(0, 160)}…` : l.trim() || '(an empty line)'}`)
      .join('\n') + (ls.length > 8 ? `\n  … and ${ls.length - 8} more ${ls.length - 8 === 1 ? 'line' : 'lines'}` : '')
  const [was, now] = [lines(before), lines(after)]
  const [came, went] = [less(now, was), less(was, now)]
  return [came.length ? `New or changed lines:\n${show(came)}` : '', went.length ? `Lines as they were before:\n${show(went)}` : ''].filter(Boolean).join('\n\n') || 'Only the ends of lines changed.'
}
