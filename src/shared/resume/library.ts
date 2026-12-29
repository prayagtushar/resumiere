import { samePerson } from './details'
import { copyFor } from './diff'
import { kindOf } from './headings'
import type { Basics, Entry, ResumeDoc } from './types'

export interface LibraryFile {
  name: string
  doc: ResumeDoc
}

export interface LibraryBullet {
  text: string
  /** "Senior Engineer, Acme" */
  from: string
  /** Names of the resumes it is in. */
  files: string[]
  /** From the same job as the entry being edited. */
  same: boolean
}

const norm = (t: string): string => t.toLowerCase().replace(/[*_]/g, '').replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim()

/**
 * Bullets written in other resumes of the same person, for reuse in one entry: those from the
 * same job first. Anything the entry already has, set aside included, is left out.
 */
export function bulletLibrary(files: LibraryFile[], here: { title: string; subtitle: string; bullets: string[]; aside?: string[] }, basics: Basics): LibraryBullet[] {
  const have = new Set([...here.bullets, ...(here.aside ?? [])].map(norm))
  const company = norm(here.subtitle)
  const title = norm(here.title)
  const out = new Map<string, LibraryBullet>()
  for (const { name, doc } of files) {
    if (!samePerson(doc.data.basics, basics)) continue
    for (const s of doc.data.sections) {
      if (s.kind !== 'entries') continue
      for (const e of s.items) {
        const same = company ? norm(e.subtitle) === company : !!title && norm(e.title) === title
        for (const text of [...e.bullets, ...(e.aside ?? [])]) {
          const key = norm(text)
          if (key.length < 4 || have.has(key)) continue
          const known = out.get(key)
          if (known) {
            if (!known.files.includes(name)) known.files.push(name)
            known.same ||= same
          } else out.set(key, { text: text.trim(), from: [e.title, e.subtitle].map((x) => x.trim()).filter(Boolean).join(', '), files: [name], same })
        }
      }
    }
  }
  return [...out.values()].sort((a, b) => Number(b.same) - Number(a.same))
}

/** What one entry of a section is called, by its heading. */
export const sectionKind = (title: string): 'school' | 'project' | 'job' | 'entry' => {
  const kind = kindOf(title)
  return kind === 'education' ? 'school' : kind === 'projects' ? 'project' : kind === 'work' ? 'job' : 'entry'
}

export interface LibraryEntry {
  entry: Entry
  /** The list it comes from, in its order. */
  among: Entry[]
  /** Names of the resumes it is in. */
  files: string[]
}

const called = (e: Entry): string => `${norm(e.title)} | ${norm(e.subtitle)}`
const size = (e: Entry): number => [...e.bullets, ...(e.aside ?? [])].filter((b) => b.trim()).length

/** Jobs, schools or projects of yours that other resumes have and this one doesn't, each with the most that was
 *  written about it. */
export function entryLibrary(files: LibraryFile[], title: string, here: ResumeDoc): LibraryEntry[] {
  const kind = kindOf(title)
  const have = new Set(here.data.sections.flatMap((s) => (s.kind === 'entries' ? s.items.flatMap((e) => [e.id, called(e)]) : [])))
  const out = new Map<string, LibraryEntry>()
  for (const { name, doc } of files) {
    if (!samePerson(doc.data.basics, here.data.basics)) continue
    for (const s of doc.data.sections) {
      if (s.kind !== 'entries' || (kind ? kindOf(s.title) !== kind : norm(s.title) !== norm(title))) continue
      for (const e of s.items) {
        if (!e.title.trim() || have.has(e.id) || have.has(called(e))) continue
        const known = out.get(called(e))
        if (!known) out.set(called(e), { entry: e, among: s.items, files: [name] })
        else {
          if (!known.files.includes(name)) known.files.push(name)
          if (size(e) > size(known.entry)) (known.entry = e), (known.among = s.items)
        }
      }
    }
  }
  return [...out.values()]
}

/** Adds one to a section of this resume, behind the one it comes after where it was written. */
export function addFromLibrary(d: ResumeDoc, section: number, { entry, among }: LibraryEntry): Entry | null {
  const s = d.data.sections[section]
  if (s?.kind !== 'entries') return null
  const { hidden: _hidden, ...made } = copyFor(d, entry)
  // The empty one a new section starts with gives way.
  s.items = s.items.filter((e) => [e.title, e.subtitle, e.date, e.location, ...e.bullets, ...(e.aside ?? [])].some((t) => t.trim()))
  let at = 0
  for (let i = among.indexOf(entry) - 1; i >= 0 && !at; i--) at = s.items.findIndex((e) => e.id === among[i].id || called(e) === called(among[i])) + 1
  s.items.splice(at, 0, made)
  return made
}

export interface LibraryItem {
  text: string
  /** The heading it is under there. */
  from: string
  files: string[]
  /** That heading is about the same as this one. */
  same: boolean
}

/** "Licenses & Certifications" and "Certifications" share a word that says what they are. */
const alike = (a: string, b: string): boolean => {
  const words = (t: string): string[] => norm(t).match(/\p{L}{5,}/gu) ?? []
  return norm(a) === norm(b) || words(a).some((w) => words(b).some((x) => x.slice(0, 6) === w.slice(0, 6)))
}

/** Certificates, awards and other single lines of yours that this resume doesn't have. */
export function itemLibrary(files: LibraryFile[], title: string, here: ResumeDoc): LibraryItem[] {
  const have = new Set(here.data.sections.flatMap((s) => (s.kind === 'list' ? s.items.map((i) => norm(i.text)) : [])))
  const out = new Map<string, LibraryItem>()
  for (const { name, doc } of files) {
    if (!samePerson(doc.data.basics, here.data.basics)) continue
    for (const s of doc.data.sections) {
      if (s.kind !== 'list') continue
      for (const { text } of s.items) {
        const key = norm(text)
        if (key.length < 2 || have.has(key)) continue
        const known = out.get(key)
        if (!known) out.set(key, { text: text.trim(), from: s.title.trim(), files: [name], same: alike(s.title, title) })
        else {
          if (!known.files.includes(name)) known.files.push(name)
          if (!known.same && alike(s.title, title)) (known.same = true), (known.from = s.title.trim())
        }
      }
    }
  }
  return [...out.values()].sort((a, b) => Number(b.same) - Number(a.same))
}
