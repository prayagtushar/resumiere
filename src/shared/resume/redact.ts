import { streetOf } from './address'
import { esc } from './tex'

/** Contact details the AI has no use for, swapped for placeholders before anything is sent. */
export interface Redacted {
  text: string
  /** Puts the real details back, so an edit the AI proposes still finds its place. */
  restore(t: string): string
}

// LaTeX may put a line-break point or an escape between any two characters.
const TEX = '(?:\\\\allowbreak(?:\\{\\})?\\s?|\\\\(?=[_%&#]))*'
export const EMAIL = new RegExp(`(?:[\\p{L}\\p{N}._%+&#-]${TEX}){1,80}@(?:${TEX}[\\p{L}\\p{N}-])+(?:${TEX}\\.(?:${TEX}[\\p{L}\\p{N}-])+)+`, 'gu')
// Written like a phone number: a country code, an area code in brackets, or 3-3-4. Bare digit
// runs are left alone, since resumes are full of dates and amounts.
export const PHONE = /(?<=tel:)[+\d][\d().\s-]{5,}\d|\+\d[\d().\s~-]{6,}\d|\(\d{2,4}\)[\s~-]*\d{3,4}[\s.~-]*\d{3,5}|(?<!\d|\d[.-])(?:\d{3}(?:[-.\s~/]|\s?[·•∙]\s?)\d{3,4}(?:[-.\s~]|\s?[·•∙]\s?)\d{4}|\d{5}[-\s~]\d{5,6})(?!\d|[.-]\d)/g

/** What may stand between a label and what it says, in plain text, Markdown ("**DOB:** 4 May") or LaTeX ("\textbf{Passport \#:} Z…"). */
const between = (words: string): string => `(?:[\\s:}*~.()–-]|\\\\?#|${words}){1,16}`
/** A few letters and at least five digits. "2015 – 2025" is how long something is good for. */
const NUMBER = '(?!(?:19|20)\\d{2}\\s?[-–]\\s?(?:19|20)?\\d{2}\\b)(?:[a-z]{2}(?: ?\\d{2}){3} ?[a-d]\\b|[a-z]{5}\\d{6}[a-z\\d]{5}\\b|[a-z]{2} \\d{2}[ -]?\\d{4} ?\\d{6,7}\\b|(?:[a-z]{1,3}-?|[a-z] )?\\d[\\d -]{3,}\\d)'
/** Numbers that say who someone is to the state, behind the words that say so: worth stealing. */
export const ID_NUMBERS = [
  new RegExp(
    `(\\b(?:social security|ssn|national insurance|passport|aadhaa?r|uan|voter[’']?s? id|driving licen[cs]e|driver[’']?s licen[cs]e|emirates id|iqama|civil id|cnic|nric|national id(?:entity)?)${between('(?:cards?|numbers?|nos?|ids?|uid(?:ai)?|is)\\b')})(${NUMBER})`,
    'gi'
  ),
  // "Passport (Indian), valid until 2031: Z1234567": a number with the shape of one, a few words on.
  new RegExp(`(\\b(?:social security|ssn|passport|aadhaa?r|voter[’']?s? id|driving licen[cs]e|driver[’']?s licen[cs]e|pan)\\b[^\\n]{1,40}?)(\\b(?:[a-z]{5}\\d{4}[a-z]|[a-z]{1,3}\\d{6,8}|\\d{4}[ -]\\d{4}[ -]\\d{4}|\\d{3}-\\d{2}-\\d{4})\\b)`, 'gi'),
  // "PAN: ABCDE1234F", which people in India pay their taxes with.
  new RegExp(`(\\bpan${between('(?:cards?|numbers?|nos?|is)\\b')})([a-z]{5}\\d{4}[a-z])\\b`, 'gi')
]
const DAY = '\\d{1,2}(?:st|nd|rd|th)?[\\s./-]{1,2}(?:\\d{1,2}|[a-z]{3,9}\\.?,?)[\\s./-]{1,2}\\d{2,4}|[a-z]{3,9}\\.? \\d{1,2}(?:st|nd|rd|th)?,? \\d{4}|\\d{4}-\\d{2}-\\d{2}'
export const BIRTHDAY = new RegExp(`((?:date of birth|birth ?date|\\bd\\.? ?o\\.? ?b\\b|\\bborn)${between('\\([^()\\n]{2,14}\\)|(?:on|is)\\b')})(${DAY})`, 'gi')

/** "Permanent Address:", "**Address for correspondence** –", "\item Address:": where someone lives comes next. */
export const HOME =
  /(?:^|[\t|•·{*,;-]|\\item)[ \t]*(?:\*\*)?(?:(?:permanent|present|current|home|residential|residence|postal|correspondence|communication|mailing|local|native|contact) ){0,2}address(?:es)?(?: for (?:communication|correspondence))?[ \t]*(?:[:}*\t]|[–-] |$)[\s:}*–-]{0,8}/i
const CODE_ENDS = /(?:^|[\s,–-])(?:[1-9]\d{2} ?\d{3}|\d{5}(?:-\d{4})?|[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}|[A-Z]\d[A-Z] ?\d[A-Z]\d)[\s.,()]*(?:india|usa?|uk|canada)?[\s.,()\\]*$/i

const OF_HOME = /^\W*(?:flat|house|h\.? ?no|door|d\.? ?no|plot|room|block|p\.? ?o|pin|zip|post|city|town|state|dist|taluka?|tehsil|mandal|vill|street|near)/i

/** The addresses behind such a label: from which line to which, and where on the first they start. One goes on below
 *  after a comma, and down to the line with the postcode. */
export function homes(lines: readonly string[]): { from: number; to: number; at: number }[] {
  /** Nothing more, or something else: a line with a label of its own. "Village: Rampur" is part of it. */
  const over = (i: number): boolean => !lines[i]?.trim() || (/^\W*[\p{L}’' .-]{2,30}\s?:|\\(?:sub)*section|\\item/u.test(lines[i]) && !OF_HOME.test(lines[i]))
  const coded = (i: number): boolean => CODE_ENDS.test(lines[i].slice(-80))
  const out: { from: number; to: number; at: number }[] = []
  for (let i = 0; i < lines.length; i++) {
    const label = lines[i].slice(0, 400).match(HOME)
    if (!label) continue
    const at = label.index! + label[0].length
    let to = i
    if (!/[\p{L}\d]/u.test(lines[i].slice(at)) && !over(i + 1)) to++
    while (to < i + 6 && !(to > i && coded(to))) {
      const code = [1, 2, 3].find((n) => !over(to + n) && coded(to + n) && ![1, 2].some((k) => k < n && over(to + k)))
      if (code && !coded(to)) to += code
      else if (/,[\s\\]*$/.test(lines[to].slice(-80)) && !over(to + 1)) to++
      else break
    }
    out.push({ from: i, to, at })
    i = to
  }
  return out
}

/** "98765 43210 / 91234 56780": some give two numbers. */
export const eachPhone = (phone: string): string[] => {
  const all = phone.split(/\s*(?:[/,;|]|\b(?:or|and)\b)\s*/i).filter((p) => p.replace(/\D/g, '').length > 6)
  return all.length > 1 ? all : [phone]
}

/** A phone number by its digits: what is saved as "404-555-0126" may stand in the text as "404 · 555 · 0126" or "+1 (404) 555 0126". */
function anyWritten(phone: string): RegExp | null {
  const digits = phone.replace(/\D/g, '')
  if (digits.length < 7) return null
  const gap = '(?:\\\\allowbreak(?:\\{\\})?|[\\s().~/·•∙\\u2010-\\u2014-]){0,4}'
  const own = digits.length === 11 && digits[0] === '1' ? digits.slice(1) : digits
  return new RegExp(`(?<!\\d)(?:\\+?1${gap})?[+(]{0,2}${[...own].join(gap)}(?!\\d)`, 'g')
}

export function redactContacts(text: string, known: string[] = [], address: string[] = []): Redacted {
  const swaps: [string, string][] = []
  const hide = (kind: string) => (found: string): string => {
    const had = swaps.find(([, real]) => real === found)
    if (had) return had[0]
    const n = swaps.filter(([p]) => p.startsWith(`<${kind}`)).length
    const holder = `<${kind}${n ? ` ${n + 1}` : ''}>`
    swaps.push([holder, found])
    return holder
  }
  let out = text
  // As typed, and as it comes out in LaTeX.
  const swap = (list: string[], kind: string): void => {
    for (const k of list.map((x) => x.trim()).filter((x) => x.length > 4)) for (const form of new Set([k, esc(k)])) out = out.replaceAll(form, () => hide(kind)(form))
  }
  const phones = known.filter((k) => !k.includes('@')).flatMap((k) => [...new Set([k, ...eachPhone(k)])])
  // Emails first: one can have the phone number in it.
  swap(known.filter((k) => k.includes('@')), 'email')
  out = out.replace(EMAIL, hide('email'))
  for (const k of phones) out = out.replace(anyWritten(k) ?? /(?!)/g, hide('phone'))
  swap(phones, 'phone')
  swap(address, 'street')
  const lines = out.split('\n')
  for (const { from, to, at } of homes(lines)) {
    const said = [lines[from].slice(at), ...lines.slice(from + 1, to + 1)]
    for (const part of streetOf(said.join('\n'))) {
      const i = said.findIndex((l) => l.includes(part))
      if (i >= 0) said[i] = said[i].replace(part, () => hide('street')(part))
    }
    said.forEach((l, i) => (lines[from + i] = i ? l : lines[from].slice(0, at) + l))
  }
  out = lines.join('\n')
  for (const id of ID_NUMBERS) out = out.replace(id, (_, label: string, said: string) => label + hide('id')(said))
  out = out.replace(BIRTHDAY, (_, label: string, said: string) => label + hide('birthday')(said))
  out = out.replace(PHONE, hide('phone'))
  return { text: out, restore: (t) => swaps.reduce((s, [holder, real]) => s.replaceAll(holder, () => real), t) }
}
