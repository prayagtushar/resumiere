import { STREET } from './address'
import { BIRTHDAY, EMAIL, HOME, homes, ID_NUMBERS } from './redact'
import type { ResumeData, Section } from './types'

/** "Age: 25", "Age - 25" and "Age- 25", but not "Age-appropriate lessons" and "Mother-baby care". */
const IS = String.raw`(?:\s*:|\s+[–-]|[–-](?=\s))\s*\S`
const PERSONAL = new RegExp(
  String.raw`^\W*(?:(?:date|year|place) of birth\b|d\.? ?o\.? ?b\.?\s*[:–-]|birth ?(?:date|year|place)\b|born(?: on| in)?\s*[:–-]?\s*\d|marital status\b|(?:gender|sex|religion|age|caste|category|blood[ -]group|mother[ -]tongue)${IS}|` +
    String.raw`age[–-]\d\d\b|(?:gender|sex)[–-](?:male|female|m|f)\b|religion[–-](?:hindu|muslim|islam|christian|sikh|jain|buddhis)|(?:caste|category)[–-](?:general|gen|obc|sc|st|ews|open|ur)\b|(?:blood[ -]group|mother[ -]tongue)[–-]\w|` +
    String.raw`(?:height|weight)(?:\s*:|\s+[–-]|[–-])\s*\d|(?:gender|sex)\s+(?:male|female|m|f)\W*$|` +
    String.raw`(?:father|mother|husband|wife|spouse|guardian)(?:[’']?s)?(?: ?name\b|${IS})|name of (?:father|mother|husband|wife|spouse)\b|aged? \d\d\b\W*$)`,
  'i'
)
/** "Religion-Zoroastrian", "caste-brahmin" and "Father-Ramesh Kumar", typed without a space. "Mother-Baby Unit" and "gender-neutral uniforms" are about the work. */
const JOINED =
  /^\W*(?:gender|sex|religion|caste|(?:father|mother|husband|wife|spouse|guardian)(?:[’']?s)?(?: ?name)?)[–-](?!(?:ad|affirming|and|appropriate|baby|balanced|based|bias|blind|centered|centred|child|children|creation|critical|daughter|disaggregated|diverse|ed|education|equal|equality|expansive|figure|fluid|friendly|identity|in|inclusive|infant|led|lens|linked|neutral|newborn|nonconforming|offender|or|parity|pay|positive|related|responsive|segregated|sensitive|son|specific|studies|support|to|tongue|trafficking|transformative|wife)\b)(\S.*)$/iu
const isJoined = (line: string): boolean => {
  const said = line.match(JOINED)?.[1].trim()
  return !!said && (/^\p{Lu}/u.test(said) || !/\s/.test(said))
}

/** "Passport No: Z1234567". */
export const isSecret = (line: string): boolean => ID_NUMBERS.some((id) => line.search(id) >= 0)
/** "Date of Birth: 14/08/1996", "Marital status: single": nothing about the work. */
export const isPersonal = (line: string): boolean => PERSONAL.test(line) || isJoined(line) || line.search(BIRTHDAY) >= 0

/** A label that stands by itself, as the cells of a table do when they are pasted. */
const OWN_LABEL =
  /^\W*(?:(?:date|year|place) of birth|d\.? ?o\.? ?b|birth ?(?:date|year|place)|marital status|blood group|mother tongue|(?:father|mother|husband|wife|spouse|guardian)(?:[’']?s)? ?name|name of (?:father|mother|husband|wife|spouse))\W*$/i
/** One that can be something else too, such as a subject at school. */
const MAYBE_LABEL = /^\W*(?:gender|sex|religion|age|caste|category|height|weight|(?:father|mother|husband|wife|spouse|guardian)(?:[’']?s)?)\W*$/i
const ID_LABEL = /^\W*(?:passport|aadhaa?r|pan|voter[’']?s? id|driving licen[cs]e|social security|ssn|national insurance|uan)(?: card)?(?: (?:no|number|id))?\W*$/i
const OTHER_LABEL = /^\W*(?:nationality|citizenship|languages?(?: known| spoken)?|hobb(?:y|ies)|interests?|strengths?|(?:full )?name|e-?mail(?: id| address)?|(?:tele)?(?:phone|mobile|contact)(?: (?:no|number))?|visa status|notice period)\W*$/i
/** Those labels, and what they say below them: a value after each, or as many values as there are labels. */
function tabled(lines: readonly string[], own: boolean): number[] {
  const sure = own || lines.some((l) => OWN_LABEL.test(l) || PERSONAL.test(l))
  const isOwn = (t: string): boolean => OWN_LABEL.test(t) || (sure && MAYBE_LABEL.test(t))
  const isLabel = (t = ''): boolean => isOwn(t) || ID_LABEL.test(t) || OTHER_LABEL.test(t)
  const out: number[] = []
  for (let i = 0; i < lines.length; i++) {
    let end = i
    while (isLabel(lines[end])) end++
    for (let n = 0; n < end - i; n++) {
      const [label, said] = [lines[i + n], lines[end + n]?.trim() ?? '']
      // "Languages Known: English" has a label of its own.
      if (!said || said.length > 80 || /^[\p{L}’' .-]{2,30}\s?:/u.test(said) || lines.slice(end, end + n).some((l) => !l.trim())) break
      if (isOwn(label) || (ID_LABEL.test(label) && /\d(?:[ -]?\d){3}/.test(said))) out.push(i + n, end + n)
    }
    if (end > i) i = end - 1
  }
  return out
}

const HOMELY = /\b(?:permanent|present|current|home|residential|residence|native|local|postal|mailing|correspondence|communication|contact) address|\baddress for\b/i
/** Which of the lines of a section say something private. Under a job, "Address:" is where the work was. */
export function privateLines(lines: readonly string[], title = '', job = false): Set<number> {
  // "Personal Details" may have an address without a word to say so.
  const own = /\b(?:personal|contact|bio[ -]?data)\b/i.test(title)
  const at = homes(lines).flatMap(({ from, to }) => (job && !own && !HOMELY.test(lines[from]) ? [] : Array.from({ length: to - from + 1 }, (_, i) => from + i)))
  return new Set([...at, ...tabled(lines, own), ...lines.flatMap((t, i) => (isSecret(t) || isPersonal(t) || (own && STREET.test(t.trim())) ? [i] : []))])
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

/** The first phone number in a line. */
const PHONE = /\+?\(?\d[\d\s().-]{6,}\d/
const reaches = (l: string): boolean => PHONE.test(l) || l.search(EMAIL) >= 0
/** Only how to reach them: "Mobile: 98765 43210". */
const onlyReach = (l: string): boolean => reaches(l) && !/\p{L}/u.test(l.replace(EMAIL, '').replace(/\b(?:(?:tele|mobile )?phone|mobile|cell|tel|mob|ph|e-?mail|contact|number|no)\b/gi, ''))
/** Those a section names, each with the lines about them: one, or a few below one another. */
export function peopleIn(s: Section): string[][] {
  const tidy = (lines: string[]): string[] => lines.map((l) => l.replace(/^\W*?(?=[\p{L}\d(+])/u, '').replace(/^: /, '').trim()).filter((l) => l && !nobody(l))
  if (s.kind === 'entries') return s.items.filter((e) => !e.hidden).map((e) => tidy([e.title, [e.subtitle, e.location].map((t) => t.trim()).filter(Boolean).join(', '), ...e.bullets])).filter((p) => p.length)
  const parts = (s.kind === 'text' ? s.body.split(/\n\s*\n/).map((p) => p.split('\n')) : [linesOf(s)]).map(tidy).filter((p) => p.length)
  return parts.flatMap((lines) => {
    // An empty line between them says it, where there isn't one person in each line.
    if (parts.length > 1 && lines.filter((l) => (reaches(l) && !onlyReach(l)) || l.split(',').length > 2).length < 2) return [lines]
    if (!lines.some(onlyReach)) return lines.map((l) => [l])
    // The name, the job, and how to reach them. After that comes the next one.
    const out: string[][] = []
    for (const l of lines) (out.length && (onlyReach(l) || !out.at(-1)!.some(reaches)) ? out.at(-1)! : out[out.push([]) - 1]).push(l)
    return out
  })
}
/** Who can tell more about the work, a line for each, also from a section that is left out of the resume. */
export const refereesOf = (data: ResumeData): string[] => data.sections.filter(isReferees).flatMap(peopleIn).map((p) => p.join(', '))

/** "Meera Shah, Store Manager, Big Basket Mart, 404-555-0126": who it is, what else is said, and how to reach them. */
export function personIn(line: string): { who: string; more: string[]; phone: string; mail: string } {
  const mail = line.match(EMAIL)?.[0] ?? ''
  const phone = line.replace(mail, '').match(PHONE)?.[0] ?? ''
  const [who = '', ...more] = line
    .replace(mail, '')
    .replace(phone, '')
    .split(/\s*[,;|•·\t\n]\s*|\s+[–—-]\s+/)
    .map((t) => t.replace(/\b(?:tele)?(?:phone|ph|tel|mob(?:ile)?|cell|e-?mail|contact)\b\.?\s*:?\s*$/i, '').replace(/^\W+|[^\p{L}\p{N}.)]+$/gu, ''))
    .filter(Boolean)
  return { who, more, phone, mail }
}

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
