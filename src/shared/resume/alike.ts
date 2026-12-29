import type { ResumeData } from './types'

/** Small things that are the same all over a tidy resume: how dates are written, and how bullets end. */

const MONTHS = 'January February March April May June July August September October November December'.split(' ')
const NAME = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const monthOf = (name: string): number => MONTHS.findIndex((m) => m.slice(0, 3).toLowerCase() === name.slice(0, 3).toLowerCase()) + 1
/** A year, in full or as '21. */
const YEAR = "((?:19|20)\\d\\d|['’]\\d\\d)"
/** One month in a date: "March 2021", "Sept. '21", "03/2021", "2021-03", or the first of "June – August 2007". */
const MONTH = new RegExp(`(?<![\\p{L}\\d/])(?:(${NAME})(\\.?),?\\s+${YEAR}|(0?[1-9]|1[0-2])/((?:19|20)\\d\\d|\\d\\d)|((?:19|20)\\d\\d)-(0[1-9]|1[0-2])(?!-\\d)|(${NAME})\\.?(?=\\s*(?:–|—|-|to)\\s*${NAME}\\b))(?![\\p{L}\\d/])`, 'giu')
const DASH = /(?<=[\p{L}\d.])(\s*[–—]\s*|\s+-+\s+|\s+(?:to|until|till)\s+|(?<=\d{4}|\d\/\d\d)-(?=[\p{L}]|\d{4}|\d\d?\/))(?=[\p{L}\d'’])/giu

/** "2010-11" is more often a school year than November: it counts as a month beside one that can only be that, as in "2010-11 to 2012-03". */
const schoolYear = (m: RegExpMatchArray): boolean => !!m[6] && Number(m[7]) === (Number(m[6]) + 1) % 100
const monthsIn = (date: string): RegExpMatchArray[] => {
  const all = [...date.matchAll(MONTH)]
  return all.some((m) => m[6] && !schoolYear(m)) ? all : all.filter((m) => !schoolYear(m))
}

/** The dash of a date range the way print has it: "2019-Present" becomes "2019 – Present". "2019 to 2022" is fine as it is. */
export const evenDash = (date: string): string => date.replace(DASH, (dash) => (/\p{L}/u.test(dash) ? dash : ' – '))

export type MonthStyle = 'short' | 'full' | 'number'
const century = (y: string): string => (y.length === 4 ? y : `${Number(y.replace(/\D/g, '')) < 40 ? 20 : 19}${y.replace(/\D/g, '')}`)

interface Month {
  month: number
  /** Empty for the first of "June – August 2007". */
  year: string
  /** Null for May, which is short and in full at once. */
  style: MonthStyle | null
}
const readMonth = ([, name, dot, year, num, numYear, isoYear, iso, lone]: RegExpMatchArray): Month => {
  const word = name ?? lone
  if (!word) return { month: Number(num ?? iso), year: century(numYear ?? isoYear), style: 'number' }
  return { month: monthOf(word), year: year ? century(year) : '', style: /^may$/i.test(word) && !dot ? null : MONTHS.some((m) => m.toLowerCase() === word.toLowerCase()) ? 'full' : 'short' }
}
export const writeMonth = (month: number, year: string, style: MonthStyle): string =>
  style === 'number' ? `${String(month).padStart(2, '0')}/${year}` : `${style === 'full' ? MONTHS[month - 1] : MONTHS[month - 1].slice(0, 3)}${year && ` ${year}`}`

const entryDates = (data: ResumeData): string[] => data.sections.flatMap((s) => (s.kind === 'entries' ? s.items.map((e) => e.date.trim()).filter(Boolean) : []))

/** Two dates that are written in different ways, and the ways they write months, the usual one first. Null when all are alike. */
export function mixedDates(data: ResumeData): { examples: [string, string]; styles: MonthStyle[] } | null {
  const seen = <K>(found: [K, string][]): [K, string][] => {
    const all = new Map<K, [string, number]>()
    for (const [k, text] of found) all.set(k, [all.get(k)?.[0] ?? text, (all.get(k)?.[1] ?? 0) + 1])
    return [...all].sort((a, b) => b[1][1] - a[1][1]).map(([k, [text]]) => [k, text])
  }
  const dates = entryDates(data)
  const styles = seen(dates.flatMap((d) => monthsIn(d).flatMap((m): [MonthStyle, string][] => ((style) => (style ? [[style, m[0]]] : []))(readMonth(m).style))))
  const dashes = seen(dates.flatMap((d) => [...d.matchAll(DASH)].map((m): [string, string] => [m[1].toLowerCase().replace(/\s+/g, ' '), d])))
  const [a, b] = styles.length > 1 ? styles : dashes.length > 1 ? dashes : []
  return a && b ? { examples: [a[1], b[1]], styles: styles.length > 1 ? styles.map(([k]) => k) : [] } : null
}

/** Every date of a job, school or project written one way. Without a style only the dashes change. */
export const withDates = (data: ResumeData, style: MonthStyle | null): ResumeData => {
  const one = (date: string): string => {
    let out = date
    // From the last to the first, so that the places of those before stay right.
    let after = ''
    for (const m of style ? monthsIn(date).reverse() : []) {
      // "15 March 2020" has no such way with numbers that everybody reads the same.
      if (style === 'number' && /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?$/i.test(date.slice(0, m.index))) continue
      const { month, year } = readMonth(m)
      // "June – August 2007" as numbers: June has the year of August.
      out = out.slice(0, m.index) + writeMonth(month, year || (style === 'number' ? after : ''), style!) + out.slice(m.index! + m[0].length)
      after = year
    }
    return out.replace(DASH, ' – ')
  }
  return { ...data, sections: data.sections.map((s) => (s.kind === 'entries' ? { ...s, items: s.items.map((e) => ({ ...e, date: one(e.date) })) } : s)) }
}

/** What a bullet ends with, apart from marks and quotes around its last words. */
const END = /[.!?:;…](?=[*”"')\]]*$)/
const SHORT = /\b(?:etc|inc|ltd|co|corp|jr|sr|st|no|dept|approx|e\.g|i\.e|u\.s|u\.k|a\.m|p\.m|ph\.d|b\.a|m\.a|b\.s|m\.s)\.[*”"')\]]*$/i
/** Two sentences need their periods, whatever the other bullets do. */
const sentences = (t: string): boolean => /[.!?][”"')]*\s+[\p{Lu}\d“"‘(]/u.test(t)
/** "Coursework: Statistics, Negotiation" is a list with a name, not a sentence. */
const LABEL = /^\W*\p{L}[\p{L} &/-]{1,28}:/u
const plain = (t: string): boolean => !!t.trim() && !sentences(t) && !LABEL.test(t) && !SHORT.test(t.trim()) && !/[!?:;…][*”"')\]]*$/.test(t.trim())
const stopped = (t: string): boolean => /\.[*”"')\]]*$/.test(t.trim())

/** Under these headings a bullet is a fact ("Minor in Music Technology"), and those have no period anywhere. */
const FACTS = /educat|academic|certif|licen[cs]|award|honou?r|publication|course|degree|training/i

/** Bullets that end the other way: with a period among those without, or the other way round. */
export function mixedStops(data: ResumeData): { on: boolean; odd: number; rest: number; at: { entry: string; index: number }[] } | null {
  const all = data.sections.flatMap((s) => (s.kind === 'entries' && !FACTS.test(s.title) ? s.items.flatMap((e) => e.bullets.flatMap((b, index) => (plain(b) ? [{ entry: e.id, index, dot: stopped(b) }] : []))) : []))
  const dots = all.filter((b) => b.dot).length
  if (all.length < 5 || !dots || dots === all.length) return null
  const on = dots * 2 > all.length
  const odd = all.filter((b) => b.dot !== on)
  return { on, odd: odd.length, rest: all.length - odd.length, at: odd.map(({ entry, index }) => ({ entry, index })) }
}

/** A period at the end of every bullet, or of none but those that need one. */
export const withStops = (data: ResumeData, on: boolean): ResumeData => {
  const one = (b: string): string => {
    const t = b.trimEnd()
    if (on) return t && !END.test(t) && !LABEL.test(t) ? `${t}.` : b
    return plain(t) && stopped(t) ? t.replace(/\.(?=[*”"')\]]*$)/, '') : b
  }
  return { ...data, sections: data.sections.map((s) => (s.kind === 'entries' && !FACTS.test(s.title) ? { ...s, items: s.items.map((e) => ({ ...e, bullets: e.bullets.map(one) })) } : s)) }
}
