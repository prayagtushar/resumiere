import { fileText, parseResume, resumeLosses } from '../../../shared/resume/parse'
import { renderers } from '../../../shared/resume/templates'
import type { ResumeDoc } from '../../../shared/resume/types'
import { dropChats } from './chats'

const KEY = 'rb-recovery'

/** What was being written and isn't in its file yet, for the next start. */
export type Kept = {
  path: string | null
  mode: 'form' | 'latex'
  content: string
  /** In LaTeX, the form it came from. */
  form?: { resume: ResumeDoc; path: string | null; saved: string } | null
  /** What the file held when this was written. */
  on?: string | null
  at: number
}

export function keep(k: Kept): void {
  const text = JSON.stringify(k)
  try {
    localStorage.setItem(KEY, text)
  } catch {
    // No room left: what isn't saved yet matters more than old chats.
    try {
      dropChats(0)
      localStorage.setItem(KEY, text)
    } catch {
    }
  }
}
export function forgetKept(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
  }
}
export function readKept(): Kept | null {
  try {
    const k: Kept | null = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return k?.content ? k : null
  } catch {
    return null
  }
}

/** The file got it after all, just before the app was stopped. */
export function isSaved(k: Kept, now: string | null): boolean {
  if (now === null || k.mode === 'latex') return k.content === now
  const [mine, file] = [k.content, now].map((text) => parseResume(text, Object.keys(renderers)))
  return !!mine && !!file && fileText(mine) === fileText(file)
}

/** Autosave would have written it a moment later: nothing to ask. `folder` is where a new resume gets its file. */
export function savesItself(k: Kept, now: string | null, folder: boolean): boolean {
  if (!k.path) return folder && k.mode === 'form'
  return now !== null && k.on === now && (k.mode === 'latex' || !resumeLosses(now, Object.keys(renderers)).length)
}
