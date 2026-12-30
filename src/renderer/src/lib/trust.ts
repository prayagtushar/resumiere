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

/** The commands of LaTeX that reach for a file, a package or the making of commands. */
const REACHES = /^\\(?:input|include|openin|read|verbatiminput|lstinputlisting|includegraphics|includepdf|InputIfFileExists|IfFileExists|file|usepackage|RequirePackage|documentclass|catcode|csname|expandafter|def|edef|gdef|xdef|let|newcommand|renewcommand|directlua|write|special|font|setmainfont|newfontfamily|fontspec)$/
/** What a change put into LaTeX, said for its owner: the commands that are new or come more often than before. */
export const addedTo = (before: string, after: string): string => {
  const count = (tex: string): Map<string, number> => {
    const n = new Map<string, number>()
    for (const c of tex.match(/\\[A-Za-z@]+|\^\^/g) ?? []) n.set(c, (n.get(c) ?? 0) + 1)
    return n
  }
  const [was, now] = [count(before), count(after)]
  const more = [...now].filter(([c, n]) => n > (was.get(c) ?? 0)).map(([c]) => c)
  const reach = more.filter((c) => c === '^^' || REACHES.test(c))
  const rest = more.filter((c) => !reach.includes(c))
  const list = (cs: string[]): string => cs.slice(0, 12).join(' ') + (cs.length > 12 ? ` and ${cs.length - 12} more` : '')
  if (!more.length) return 'The change adds no commands, only words.'
  return [reach.length ? `It adds commands that can read files or make new commands: ${list(reach)}` : 'It adds no command that reads a file.', rest.length ? `Other commands it adds: ${list(rest)}` : ''].filter(Boolean).join('\n')
}
