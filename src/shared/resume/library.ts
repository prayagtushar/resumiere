import type { ResumeDoc } from './types'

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
 * Bullets written in other resumes, for reuse in one entry: those from the
 * same job first. Anything the entry already has, set aside included, is left out.
 */
export function bulletLibrary(files: { name: string; doc: ResumeDoc }[], here: { title: string; subtitle: string; bullets: string[]; aside?: string[] }): LibraryBullet[] {
  const have = new Set([...here.bullets, ...(here.aside ?? [])].map(norm))
  const company = norm(here.subtitle)
  const title = norm(here.title)
  const out = new Map<string, LibraryBullet>()
  for (const { name, doc } of files)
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
  return [...out.values()].sort((a, b) => Number(b.same) - Number(a.same))
}
