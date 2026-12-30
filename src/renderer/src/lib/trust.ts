import { WIN } from './platform'

/** On a Mac the LaTeX engine is shut in, and can read nothing but its own files. Windows has no such thing for
 *  it, so there a LaTeX file from somewhere else is drawn only after its owner has said so, once for each file.
 *  The resumes made in the form are the app's own LaTeX and need no asking. */
const KEY = 'rb-trusted-tex'

const all = (): string[] => {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(kept) ? kept.filter((p): p is string => typeof p === 'string') : []
  } catch {
    return []
  }
}

export function texTrusted(path: string | null | undefined): boolean {
  return !WIN || !path || all().includes(path)
}

export function trustTex(path: string): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([...new Set([...all(), path])].slice(-500)))
  } catch {
    // Without a place to keep it, the question comes again.
  }
}
