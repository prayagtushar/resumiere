import { streetOf } from './address'
import { esc } from './tex'

const GAPS: Record<string, string> = { email: '[your email address]', phone: '[your phone number]', street: '[your address]' }
const MARK = /<(email|phone|street|id|birthday)(?: \d+)?>/g
/** Whether something that was held back is left in it as its mark. */
export const isMarked = (text: string): boolean => text.search(MARK) >= 0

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
export const PHONE = /(?<=tel:)[+\d][\d().\s-]{5,}\d|\+1[ ().~-]{0,3}\d{3}[ ().~-]{0,3}\d{3}[ .~-]{0,3}\d{4}(?!\d)|(?<![\d.,$€£-])1[-. ]\d{3}[-. ]\d{3}[-. ]\d{4}(?!\d|[.-]\d)|\+\d(?:[\d()~-]|[^\S\n]|\.(?!\s)){5,}\d\d|\(\d{2,4}\)[\s~-]*\d{3,4}[\s.~-]*\d{3,5}|(?<!\d|\d[.-])(?:\d{3}(?:[-.\s~/]|\s?[·•∙]\s?)\d{3,4}(?:[-.\s~]|\s?[·•∙]\s?)\d{4}|(?!\d{3}00[-\s~]\d{3,4}00(?!\d))\d{5}[-\s~]\d{5,6})(?!\d|[.-]\d)/g

const CHAT = String.raw`(?:https?:\/\/)?(?:[\w-]{1,30}\.){0,3}(?:(?:wa\.me|whatsapp\.com|signal\.me|viber\.com)\/|t\.me\/(?=\+|%2B))[^\s()[\]{}<>"]{0,200}?\d{7}[^\s()[\]{}<>"]*`
/** A phone number that is a link: "https://wa.me/919876543210". */
export const CHAT_LINK = new RegExp(CHAT, 'gi')
/** Whether an address only leads to somebody's phone. */
export const isCall = (url: string): boolean => new RegExp(`^\\s*(?:(?:tel|sms|callto|whatsapp|viber|facetime(?:-audio)?):|${CHAT})`, 'i').test(url)

/** As people type them, with fewer signs: "5035550199", "0412 345 678", "503 5550199". No date, and no amount. */
const TYPED =
  /(?<![\d.,$€£₹/-])(?!\d\d[ -]\d\d[ -](?:19|20)\d\d)(?:\d{10,13}|0(?=(?:[ -]?\d){8})\d{1,4}(?:[ -]\d{2,8}){1,4}|\d{3}[-. ]\d{7}|(?!19|20)\d{4} \d{3} \d{3})(?![\d%]|[.,-]\d)/g
/** "22 Birch Street" anywhere. "12 New York Court filings" is no address, so the ambiguous words need its end behind them. */
const DOOR =
  /(?<![\d$€£₹.,-])\d{1,5}[A-Za-z]?[ \t]+(?:(?:\p{Lu}[\p{L}'’-]*\.?|\d{1,3}(?:st|nd|rd|th))[ \t]+){1,4}(?:(?:Street|Avenue|Road|Lane|Drive|Boulevard|Parkway|Highway)\b|(?:St|Ave|Rd|Ln|Dr|Blvd|Court|Ct|Way|Place|Pl|Pkwy|Terrace|Hwy|Crescent|Close|Square)\b(?=\.?[ \t]*(?:[,;)|·•\\\n]|$|\.\s|(?:Apt|Suite|Unit|#))))\.?/gu
/** What somebody says about where they live: "my address is…", "\address{…}". */
const LIVES = /(\baddress (?:is|to|as) |\\(?:mail)?address(?:\[[^\]]*\])?\{)([^{}\n<]{5,200})/gi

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

/** With `own`, "<phone>" and "<email>" are the ones in `known`, whatever else the text has: an answer can use them. What
 *  isn't known comes back as a gap to fill in. */
export function redactContacts(text: string, known: string[] = [], address: string[] = [], own = false): Redacted {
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
  const theirs = (kind: string, real = ''): void => {
    if (own && !swaps.some(([p]) => p === `<${kind}>`)) hide(kind)(real.trim() || GAPS[kind])
  }
  const emails = known.filter((k) => k.includes('@'))
  const phones = known.filter((k) => !k.includes('@')).flatMap((k) => [...new Set([k, ...eachPhone(k)])])
  // Emails first: one can have the phone number in it.
  swap(emails, 'email')
  theirs('email', emails[0])
  out = out.replace(EMAIL, hide('email'))
  for (const k of phones) out = out.replace(anyWritten(k) ?? /(?!)/g, hide('phone'))
  swap(phones, 'phone')
  theirs('phone', phones[0])
  swap(address, 'street')
  out = out.replace(LIVES, (_, label: string, said: string) => label + streetOf(said).reduce((s, part) => (part.length > 2 ? s.replace(part, () => hide('street')(part)) : s), said))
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
  out = out.replace(CHAT_LINK, hide('phone')).replace(PHONE, hide('phone')).replace(TYPED, hide('phone')).replace(DOOR, hide('street'))
  return {
    text: out,
    // The last first: a street that was hidden may have had an email address in it.
    restore: (t) => swaps.reduceRight((s, [holder, real]) => s.replaceAll(holder, () => real), t).replace(MARK, (mark, kind: string) => (own && !text.includes(mark) ? (GAPS[kind] ?? mark) : mark))
  }
}

/** Everything the AI is told, with contact details held back in one go: a number typed into the chat and the one in the
 *  resume each get a mark of their own, or the old one would come back for the new. The first of a kind is always one of
 *  those in `known`, if there are any. */
export function holdBack(parts: string[], known: string[], street: string[] = []): { parts: string[]; restore: Redacted['restore'] } {
  const seam = '\n\u0001\n'
  const { text, restore } = redactContacts(parts.map((x) => x.replaceAll('\u0001', '')).join(seam), known, street, known.length > 0)
  return { parts: text.split(seam), restore }
}
