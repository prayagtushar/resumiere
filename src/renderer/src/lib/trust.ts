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
