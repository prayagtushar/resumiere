import { STREET } from './address'
import { BIRTHDAY, EMAIL, HOME, homes, ID_NUMBERS, PHONE } from './redact'
import type { ResumeData, Section } from './types'

const PERSONAL =
  /^\W*(?:(?:date|year|place) of birth\b|d\.? ?o\.? ?b\.?\s*[:–-]|birth ?(?:date|year|place)\b|born(?: on| in)?\s*[:–-]?\s*\d|marital status\b|(?:gender|sex|religion|age|caste|category|blood group|mother tongue)\s*[:–-]\s*\S|(?:father|mother|husband|wife|spouse|guardian)(?:[’']?s)?(?: ?name\b|\s*[:–-]\s*\S)|name of (?:father|mother|husband|wife|spouse)\b|aged? \d\d\b\W*$)/i

/** "Passport No: Z1234567". */
export const isSecret = (line: string): boolean => ID_NUMBERS.some((id) => line.search(id) >= 0)
/** "Date of Birth: 14/08/1996", "Marital status: single": nothing about the work. */
export const isPersonal = (line: string): boolean => PERSONAL.test(line) || line.search(BIRTHDAY) >= 0

const HOMELY = /\b(?:permanent|present|home|residential|residence|native|local) address/i
/** Which of the lines of a section say something private. Under a job, "Address:" is where the work was. */
export function privateLines(lines: readonly string[], title = '', job = false): Set<number> {
  const at = homes(lines).flatMap(({ from, to }) => (job && !HOMELY.test(lines[from]) ? [] : Array.from({ length: to - from + 1 }, (_, i) => from + i)))
  // "Personal Details" may have an address without a word to say so.
  const own = /\b(?:personal|contact|bio[ -]?data)\b/i.test(title)
  return new Set([...at, ...lines.flatMap((t, i) => (isSecret(t) || isPersonal(t) || (own && STREET.test(t.trim())) ? [i] : []))])
}

/** What a section says, line by line. */
const linesOf = (s: Section): string[] =>
  s.kind === 'text' ? s.body.split('\n') : s.kind === 'list' ? s.items.map((l) => l.text) : s.kind === 'skills' ? s.items.map((r) => `${r.label}: ${r.value}`) : s.items.flatMap((e) => [e.title, e.subtitle, e.location, ...e.bullets])

/** "Permanent Address" as a heading, and the address below it. */
const isHome = (title: string): boolean => !!title.trim() && title.trim().match(HOME)?.[0].length === title.trim().length
/** Other people, and how to reach them: they never said that anyone may. */
export const isReferees = (s: Section): boolean => /^(?:\p{L}+ )?(?:references?|referees?)$/iu.test(s.title.trim()) && linesOf(s).some((l) => l.search(PHONE) >= 0 || l.search(EMAIL) >= 0)

/** The resume without what is only between you and an employer who asks for it. A section with nothing else in it goes too. */
export function withoutPersonal(data: ResumeData): ResumeData {
  return {
    ...data,
    sections: data.sections.flatMap((s): Section[] => {
      if (isReferees(s) || isHome(s.title)) return []
      if (s.kind === 'entries')
        return [
          {
            ...s,
            items: s.items.map((e) => {
              const gone = privateLines(e.bullets, s.title, true)
              return gone.size ? { ...e, bullets: e.bullets.filter((_, i) => !gone.has(i)) } : e
            })
          }
        ]
      const lines = linesOf(s)
      const gone = privateLines(lines, s.title)
      if (!gone.size) return [s]
      if (gone.size === lines.filter((l) => l.trim()).length) return []
      if (s.kind === 'text') return [{ ...s, body: lines.filter((_, i) => !gone.has(i)).join('\n') }]
      return [s.kind === 'list' ? { ...s, items: s.items.filter((_, i) => !gone.has(i)) } : { ...s, items: s.items.filter((_, i) => !gone.has(i)) }]
    })
  }
}
