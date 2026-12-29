import { STREET } from './address'
import { BIRTHDAY, HOME, homes, ID_NUMBERS } from './redact'
import type { ResumeData, Section } from './types'

/** "Age: 25", "Age - 25" and "Age- 25", but not "Age-appropriate lessons" and "Mother-baby care". */
const IS = String.raw`(?:\s*:|\s+[–-]|[–-](?=\s))\s*\S`
const PERSONAL = new RegExp(
  String.raw`^\W*(?:(?:date|year|place) of birth\b|d\.? ?o\.? ?b\.?\s*[:–-]|birth ?(?:date|year|place)\b|born(?: on| in)?\s*[:–-]?\s*\d|marital status\b|(?:gender|sex|religion|age|caste|category|blood group|mother tongue)${IS}|` +
    String.raw`age[–-]\d\d\b|(?:gender|sex)[–-](?:male|female|m|f)\b|religion[–-](?:hindu|muslim|islam|christian|sikh|jain|buddhis)|(?:caste|category)[–-](?:general|gen|obc|sc|st|ews|open|ur)\b|(?:blood group|mother tongue)[–-]\w|` +
    String.raw`(?:father|mother|husband|wife|spouse|guardian)(?:[’']?s)?(?: ?name\b|${IS})|name of (?:father|mother|husband|wife|spouse)\b|aged? \d\d\b\W*$)`,
  'i'
)

/** "Passport No: Z1234567". */
export const isSecret = (line: string): boolean => ID_NUMBERS.some((id) => line.search(id) >= 0)
/** "Date of Birth: 14/08/1996", "Marital status: single": nothing about the work. */
export const isPersonal = (line: string): boolean => PERSONAL.test(line) || line.search(BIRTHDAY) >= 0

const HOMELY = /\b(?:permanent|present|current|home|residential|residence|native|local|postal|mailing|correspondence|communication|contact) address|\baddress for\b/i
/** Which of the lines of a section say something private. Under a job, "Address:" is where the work was. */
export function privateLines(lines: readonly string[], title = '', job = false): Set<number> {
  // "Personal Details" may have an address without a word to say so.
  const own = /\b(?:personal|contact|bio[ -]?data)\b/i.test(title)
  const at = homes(lines).flatMap(({ from, to }) => (job && !own && !HOMELY.test(lines[from]) ? [] : Array.from({ length: to - from + 1 }, (_, i) => from + i)))
  return new Set([...at, ...lines.flatMap((t, i) => (isSecret(t) || isPersonal(t) || (own && STREET.test(t.trim())) ? [i] : []))])
}

/** What a section says, line by line. */
const linesOf = (s: Section): string[] =>
  s.kind === 'text' ? s.body.split('\n') : s.kind === 'list' ? s.items.map((l) => l.text) : s.kind === 'skills' ? s.items.map((r) => `${r.label}: ${r.value}`) : s.items.flatMap((e) => [e.title, e.subtitle, e.location, ...e.bullets])

/** "Permanent Address" as a heading, and the address below it. */
const isHome = (title: string): boolean => !!title.trim() && title.trim().match(HOME)?.[0].length === title.trim().length
export const ON_REQUEST = /^\W*(?:(?:professional |personal )?references?(?: are| is| will be)?|excellent references)\b.{0,24}\b(?:available|provided|furnished|supplied|given|on|upon)\b.{0,24}\b(?:request|demand)\b\W*$/i
/** Under the heading "References", the rest of the sentence is enough. */
export const REQUEST_ONLY = /^\W*(?:(?:will be |are |is |gladly )*(?:available|provided|furnished|supplied|given) )?(?:on|upon|by) request\W*$/i
/** Made of these words alone, a line names nobody. "Dana Whitfield, more on request" does. */
const nobody = (l: string): boolean =>
  /^[^\p{L}\p{N}@]*(?:(?:professional|personal|excellent|references?|referees?|names?|contact|details?|list|full|and|of|a|my|are|is|will|can|be|gladly|happily|available|provided|furnished|supplied|given|sent|on|upon|by|your|request|demand)\b[^\p{L}\p{N}@]*)*$/iu.test(l)
/** Other people, and mostly how to reach them: they never said that anyone may. */
export const isReferees = (s: Section): boolean => /^\W*(?:[\p{L}&]+ ){0,3}(?:references?|referees?)\b/iu.test(s.title) && linesOf(s).some((l) => !nobody(l))

/** Who can tell more about the work, a line for each, also from a section that is left out of the resume. */
export const refereesOf = (data: ResumeData): string[] =>
  data.sections
    .filter(isReferees)
    .flatMap((s) => (s.kind === 'entries' ? s.items.map((e) => [e.title, e.subtitle, e.location, ...e.bullets].map((t) => t.trim()).filter(Boolean).join(', ')) : linesOf(s)))
    .map((l) => l.replace(/^\W*?(?=[\p{L}\d(+])/u, '').replace(/^: /, '').trim())
    .filter((l) => !nobody(l))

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
              const kept = (lines: string[]): string[] => {
                const gone = privateLines(lines, s.title, true)
                return gone.size ? lines.filter((_, i) => !gone.has(i)) : lines
              }
              return { ...e, bullets: kept(e.bullets), ...(e.aside ? { aside: kept(e.aside) } : {}) }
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
