import { saysKind } from './company'
import { unmark } from './exports'
import { isReferees, linesOf, nobody } from './personal'
import { JOB_WORD } from './readPost'
import { EMAIL } from './redact'
import type { ResumeData, Section } from './types'

/** Somebody who can tell more about the work, as a References section names them. */
export interface Referee {
  who: string
  /** Their job, their company, how they know each other: a line each, as it was typed. */
  about: string[]
  phones: string[]
  mails: string[]
}

const NUMBER = /\+?\(?\d[\d\s().-]{6,}\d(?:,?\s*(?:ext\.?|extn\.?|x)\s*\d{1,6}\b)?/gi
/** "2019-2023" and "12.03.2019" are no numbers to call. */
const DAYS = /^(?:(?:19|20)\d\d\s*[-–.]?\s*(?:19|20)\d\d|\d{1,2}([-./ ])\d{1,2}\1(?:19|20)\d\d)$/
const phonesIn = (l: string): string[] => (l.replace(EMAIL, ' ').match(NUMBER) ?? []).filter((n) => !DAYS.test(n.trim()) && n.replace(/\D/g, '').length > 6)
const mailsIn = (l: string): string[] => l.match(EMAIL) ?? []
const reaches = (l: string): boolean => phonesIn(l).length + mailsIn(l).length > 0

/** What only says what kind of number that is: "Phone:", "Work email", "(cell)", "T:". */
const LABELS = /\b(?:tele|e|cell|work|home|office|personal|direct|day|evening|main|desk)?[- ]?(?:phone|mail)\b|\b(?:mobile|cell(?:ular)?|tel|mob|ph|fax|contact|number|no|office|home|work|direct|desk|main|personal|whats ?app|or|and|at|by|on)\b|(?<!\p{L})[TPMEHWCOFD](?=\s*[:.]|\s*$)/giu
/** The words of a line without the ways to reach them. */
const words = (l: string): string => phonesIn(l).reduce((t, n) => t.replace(n, ' '), l.replace(EMAIL, ' '))
const onlyReach = (l: string): boolean => reaches(l) && !/\p{L}/u.test(words(l).replace(LABELS, ''))

const TITLE = /^(?:dr|prof(?:essor)?|mr|mrs|ms|miss|mx|rev|sir|fr|sr|er|adv|capt|col|maj|lt|sgt|smt|shri|sri)\.?\s+/i
const NAME = /^\p{Lu}[\p{L}'’.-]*(?:\s+(?:(?:de|da|del|della|der|den|van|von|bin|binte?|al|la|le|di|dos|das|du|st\.?|ter|ten|el|ibn|y|e)\s+)*\p{Lu}[\p{L}'’.-]*){0,4}$/u
const LEADS = /\b(?:manager|director|supervisor|lead(?:er)?|head|chief|officer|president|owner|founder|professor|teacher|lecturer|principal|dean|nurse|doctor|physician|engineer|coordinator|administrator|consultant|partner|chef|foreman|superintendent|captain|editor|analyst|specialist|assistant|associate|colleague|mentor|coach|[CV][EFTOP]O?|HR|HOD)\b/i
/** Trades that are surnames as well: "John Baker", but not "Head Baker". */
const TRADE = /^\p{Lu}\p{Ll}+(?: \p{Lu}\.?| \p{Lu}\p{Ll}+)? (?:baker|barber|bishop|brewer|butler|captain|carpenter|carter|chef|clark|clerk|coach|cook|cooper|dean|driver|farmer|fisher|gardener|gardner|glover|guard|head|hunter|judge|major|marshall?|mason|miller|nurse|page|parker|porter|potter|sergeant|shepherd|singer|smith|taylor|tailor|turner|walker|weaver)$/iu
const KINDS = /^(?:head|senior|junior|lead|chief|assistant|associate|deputy|general|store|shop|office|operations|project|product|team|shift|night|day|floor|kitchen|sales|regional|area|branch|executive|principal|staff|registered|charge|school|master|pastry|line|sous|truck|bus|delivery|former|account|accounts|finance|legal|customer|client|marketing|creative|art|technical|software|site|field|service|support|security|health|care|clinical|medical|dental|nursing|ward|practice|program(?:me)?|training|department|vice|co)\b/i
/** A job or a firm, and nobody's name. */
const isWork = (t: string): boolean => /^The /.test(t) || saysKind(t) || ((JOB_WORD.test(t) || LEADS.test(t)) && (!TRADE.test(t) || KINDS.test(t)))
/** "Dr. Ana Ruiz", and not "Professor of Engineering" or "Sr. Manager". */
const isTitled = (t: string): boolean => TITLE.test(t) && /^\p{Lu}(?!merit)/u.test(t.replace(TITLE, '')) && !(/^(?:s|e|adv|capt|col|maj|lt|sgt)/i.test(t) && isWork(t.replace(TITLE, '')))
const isName = (t: string): boolean => isTitled(t) || (NAME.test(t) && !isWork(t))
const isSentence = (l: string): boolean => /[.!?]$/.test(l) && /\p{Ll}{2,} \p{Ll}+ /u.test(l)
/** "Relationship: former manager" */
const LABELLED = /^\p{L}[\p{L} ]{2,30}:\s*\S/u
/** The words with which such a line begins say who or what follows, and that shows. */
const SAID = /^(?:(?:full )?name|refere(?:e|nce)(?: (?:\d+|one|two|three))?|(?:job )?title|position|designation|role|company|organi[sz]ation|employer|address)\s*:\s*/i
const NAMED = /^(?:(?:full )?name|refere(?:e|nce)(?: (?:\d+|one|two|three))?)\s*:\s*\S/i

const parts = (t: string): string[] =>
  t
    // "Ana Ruiz (Operations Manager)", "Ana Ruiz at Harbor House"
    .replace(/\s*\(([^()\d]{3,})\)/g, ', $1')
    .replace(/^(.{3,40}?)\s+(?:at|@)\s+(?=\p{Lu})/u, (all, name: string) => (isName(name) ? `${name}, ` : all))
    .split(/\s*[,;|•·\t]\s*|\s+[–—-]\s+/)
    .map((p) => p.trim())
    .filter(Boolean)

/** A line as its words and the ways to reach them. */
function read(l: string): { text: string; phones: string[]; mails: string[] } {
  const [phones, mails] = [phonesIn(l), mailsIn(l)]
  if (!phones.length && !mails.length) return { text: l, phones, mails }
  // Without the "Phone:" and the "(cell)" that stood beside them, and with the marks between the words as they were.
  const text = words(l)
    .split(/(\s*[,;|•·\t]\s*|\s+[–—-]\s+)/)
    .map((p, i) => (i % 2 ? p : p.replace(/\(\s*\p{L}*\s*\)/gu, '').replace(new RegExp(`(?:\\s*(?:${LABELS.source})\\s*[:.]?)+\\s*[:(]?\\s*$`, 'iu'), '').replace(/^[\s:.()/-]+(?=\p{L}|$)|[\s:(/-]+$/gu, '')))
  const out: string[] = []
  for (let i = 0; i < text.length; i += 2) if (text[i].trim()) out.push(`${out.length ? text[i - 1] : ''}${text[i].trim()}`)
  return { text: out.join(''), phones: phones.map((p) => p.trim()), mails }
}

/** The lines of each person in a section. */
function groups(s: Section): string[][] {
  const tidy = (l: string): string => unmark(l).replace(/^\s*(?:[-–—•*·▪◦‣>]+|\(?\d{1,2}[.)])\s+/, '').replace(/^\W*?(?=[\p{L}\d(+])/u, '').trim()
  const there = (l: string): boolean => !!l && !nobody(l)
  if (s.kind === 'entries') return s.items.filter((e) => !e.hidden).map((e) => [e.title, [e.subtitle, e.location].map((t) => t.trim()).filter(Boolean).join(', '), ...e.bullets, EMAIL.test(e.url) ? e.url.replace(/^mailto:/i, '') : ''].map(tidy).filter(there)).filter((p) => p.length)

  // What stands below an empty line, and with nothing in the first line but "The following people have agreed to speak for me:".
  const all = linesOf(s).map(tidy)
  const lines = all.map((text, i) => ({ text, apart: i > 0 && !all[i - 1] })).filter((l) => there(l.text))
  if (lines.length > 1 && !reaches(lines[0].text) && !isName(parts(lines[0].text)[0]) && (/^(?:the|these|following|below|here|please|you|all|i|my)\b.*[:.]$/i.test(lines[0].text) || /\p{Ll}{2,} \p{Ll}{2,} .*:$/u.test(lines[0].text))) lines.shift()
  const [some, spaced] = [lines.some((l) => onlyReach(l.text)), lines.some((l) => l.apart)]
  const head = (l: string): string[] => parts(read(l.replace(SAID, '')).text)
  const named = lines.some((l) => isName(head(l.text)[0] ?? ''))
  const out: string[][] = []
  lines.forEach(({ text: l, apart }, i) => {
    const mine = out.at(-1)
    const [first = '', ...more] = head(l)
    const next = lines[i + 1]?.text
    const begins = (): boolean => {
      if (!mine || NAMED.test(l)) return true
      if (onlyReach(l) || (!isName(first) && (LABELLED.test(l) || isSentence(l)))) return false
      const reached = mine.some(reaches)
      // Nobody is written with capitals: one in each line, or in the lines down to a number.
      if (!named) return some || spaced ? reached || apart : true
      if (!isName(first)) return !isWork(first) && reached && (reaches(l) || (!!next && onlyReach(next)))
      if (more.length || reaches(l) || reached || apart) return true
      // A name alone, or the firm of the one above it: "Copper Kettle", "Marlow".
      const [done, below] = [mine.flatMap(head).slice(1).some(isWork), !!next && isWork(head(next)[0] ?? '') && !/\b(?:my|former|colleague|mentor|known)\b/i.test(next)]
      if (isTitled(first) || (done && below && /\s/.test(first))) return true
      if (some || spaced || !/\s/.test(first)) return false
      return below || !(mine.length === 2 && isWork(mine[1]))
    }
    if (begins()) out.push([l])
    else mine!.push(l)
  })
  return out
}

/** The people a section names. */
export function peopleIn(s: Section): Referee[] {
  return groups(s).map((lines) => {
    const all = lines.map((l) => read(l.replace(SAID, '')))
    const [who = '', ...more] = parts(all[0].text)
    // One in a line of its own, whose job and firm come behind the name.
    const about = [more.join(', '), ...all.slice(1).map((l) => l.text)].filter(Boolean)
    return { who: who || all[0].text, about, phones: [...new Set(all.flatMap((l) => l.phones))], mails: [...new Set(all.flatMap((l) => l.mails))] }
  })
}
const referees = (data: ResumeData): Referee[] => data.sections.filter(isReferees).flatMap(peopleIn)

/** Who can tell more about the work, a line for each, also from a section that is left out of the resume. */
export const refereesOf = (data: ResumeData): string[] =>
  referees(data).map(({ who, about, phones, mails }) => {
    const [said, facts] = [about.filter(isSentence), about.filter((l) => !isSentence(l))]
    return [[who, ...facts, ...phones, ...mails].filter(Boolean).join(', '), ...said].join('. ')
  })

/** Each of them as a form asks for them. */
export function refereeParts(data: ResumeData): { who: string; job: string; company: string; phones: string[]; mails: string[]; line: string }[] {
  const lines = refereesOf(data)
  return referees(data).map(({ who, about, phones, mails }, i) => {
    const more = about.filter((l) => !isSentence(l)).flatMap(parts)
    const job = more.findIndex((t) => LEADS.test(t))
    const as = job >= 0 ? job : more.length > 1 ? 0 : -1
    return { who, job: more[as] ?? '', company: more.filter((_, n) => n !== as).join(', '), phones, mails, line: lines[i] }
  })
}
