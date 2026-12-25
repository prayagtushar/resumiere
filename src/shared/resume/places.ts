import { formTextFor, printedWords } from './synctex'
import type { ResumeData } from './types'

/**
 * Names for the form's fields, so a check or tip can point at one. The form
 * puts the same name on the field as `data-at`:
 *   basics.email · <id>.title · <entry id>.bullet.2 · add:Skills (a section that isn't there yet)
 */
export const place = (id: string, field: string): string => `${id}.${field}`
export const bulletPlace = (entryId: string, index: number): string => `${entryId}.bullet.${index}`

/** The section, entry or skill group that sits somewhere else in `now`, when nothing was added or taken out. */
export function movedPlace(was: ResumeData, now: ResumeData): string | null {
  const find = (a: { id: string }[], b: { id: string }[]): string | undefined => {
    const i = a.length === b.length ? b.findIndex((x, n) => x.id !== a[n].id) : -1
    if (i < 0) return undefined
    const without = (list: { id: string }[], id: string): string => list.map((x) => x.id).filter((x) => x !== id).join()
    // One of the two at the first difference moved: without it, both lists read the same. When two
    // neighbours traded places that is true of both, and the lower one shows the pair.
    return [a[i].id, b[i].id].find((id) => without(a, id) === without(b, id))
  }
  const sections = now.sections.map((s) => {
    const old = was.sections.find((x) => x.id === s.id)
    if ((s.kind !== 'entries' && s.kind !== 'skills') || old?.kind !== s.kind) return undefined
    const id = find(old.items, s.items)
    return id && place(id, s.kind === 'skills' ? 'label' : 'title')
  })
  const section = find(was.sections, now.sections)
  return section ? place(section, 'title') : (sections.find((x) => x) ?? null)
}

/** The lines (from 1) of the generated LaTeX that print a field's text. Lines that share too few
 *  words with it are passed over unread, so this is quick enough to run after every compile. */
export function linesPrinting(data: ResumeData, lines: string[], text: string): number[] {
  const own = printedWords(text)
  const words = new Set(own)
  return lines.flatMap((l, i) => {
    const line = new Set(printedWords(l))
    const could = own.filter((w) => line.has(w)).length >= own.length * 0.6 || [...line].filter((w) => words.has(w)).length >= line.size * 0.8
    return own.length && line.size && could && formTextFor(data, l, text.trim()) === text ? [i + 1] : []
  })
}
