/** Reading the dates of a job or a school, however they are written. */

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
const TIMES: Record<string, number> = { spring: 2, summer: 5, fall: 8, autumn: 8, winter: 11, early: 0, mid: 5, late: 9, q1: 0, q2: 3, q3: 6, q4: 9 }

const NOW = /\b(?:present|now|current(?:ly)?|today|ongoing|(?:to|till?|until)\s*date)\b|[–—-]\s*date\b/i

const Y = '(?:19|20)\\d\\d'
/** What stands between the two ends of a range. Not the dash of "2019-06" or "Jun-2019". */
const BETWEEN = new RegExp(
  [
    '\\s*[–—]\\s*',
    '\\s+(?:-+|to|through|thru|until|till)\\s+',
    `(?<=${Y})-(?=${Y}|\\d\\d?/|[a-z]{3})`,
    `(?<=${Y})/(?=${Y})`,
    // "2019-20" and "2010-11" are years of a school; "2019-06" is a month.
    `(?<=\\b${Y})[-/](?=(?:1[3-9]|[2-9]\\d)$)`,
    `(?<=\\b20(?:09-(?=10$)|10-(?=11$)|11-(?=12$)))`,
    `(?<=\\d/\\d\\d)-(?=\\d\\d?/|${Y}|[a-z]{3})`,
    `(?<=[’']\\d\\d)-(?=[’'a-z])`,
    '(?<=[a-z]\\.?)-(?=[a-z]{3})'
  ].join('|'),
  'i'
)

const bare = (date: string): string => date.trim().replace(/\s*\([^()]*\)$/, '')
/** Where dates without an end start: "Since 2022", "From June 2021", "2021 onwards", "2021+" and "2021 –". */
function startOf(date: string): string | null {
  const said = bare(date)
  const from = /^from\s+(.+)$/i.exec(said)?.[1]
  return /^since\s+(.+)$/i.exec(said)?.[1] ?? /^(?:from\s+)?(.*\S)\s*(?:\bonwards?|(?<=\d\s*)\+|[–—-])$/i.exec(said)?.[1] ?? (from && from.split(BETWEEN).length === 1 ? from : null)
}
/** Whether these dates go on: "2021 – Present", "June 2019 to date", or without an end. */
export const goesOn = (date: string): boolean => NOW.test(date) || startOf(date) !== null

/** "Mar 2019 – Present" as its two ends, and "Since 2019" with "Present" for the second. Null for a single date or more than two. */
export function endsOf(date: string): [string, string] | null {
  const start = startOf(date)
  if (start !== null) return [start, 'Present']
  const [from, to, ...more] = bare(date).replace(/^from\s+/i, '').split(BETWEEN)
  if (!from || !to || more.length) return null
  const year = from.match(new RegExp(Y))?.[0]
  return [from, /^\d\d$/.test(to) && year ? year.slice(0, 2) + to : to]
}

/** The year of a date and its month from 0, or null for a year by itself. */
export function read(text: string): { year: number; month: number | null } | null {
  const short = text.match(/(?:['’/]|\p{L}-)(\d\d)$/u)?.[1]
  const year = text.match(new RegExp(Y))?.[0] ?? (short && (Number(short) < 50 ? '20' : '19') + short)
  if (!year) return null
  const at = (month: number | null): { year: number; month: number | null } => ({ year: Number(year), month })
  const words = text.toLowerCase().match(/q[1-4]|\p{L}{3,}/gu) ?? []
  for (const w of words) {
    const month = MONTHS.indexOf(w.slice(0, 3))
    if (month >= 0) return at(month)
    if (TIMES[w.replace(/s$/, '')] !== undefined) return at(TIMES[w.replace(/s$/, '')])
  }
  // "06/2019", "06/19", "06/15/2019", "2019-06".
  const [, a, b] = text.match(/^(\d\d?)[/.-](?:(\d\d?)[/.-])?(?:\d\d)?\d\d$/) ?? []
  const month = a ? (Number(a) > 12 && b ? Number(b) : Number(a)) : Number(text.match(/^(?:19|20)\d\d[/.-](\d\d)/)?.[1] ?? 0)
  return at(month >= 1 && month <= 12 ? month - 1 : null)
}

/** One date in months since the year 0, or null when it can't be told. A year by itself is its January. */
export function moment(text: string, now: Date): number | null {
  if (NOW.test(text) || /^date$/i.test(text.trim())) return now.getFullYear() * 12 + now.getMonth()
  const d = read(text.trim())
  return d && d.year * 12 + (d.month ?? 0)
}
const COUNTS = 'one two three four five six seven eight nine ten eleven twelve'.split(' ')
const SEASONS = 'spring|summer|fall|autumn|winter'
/** The years that words stand for on this day: "last year", "two years ago", "this summer", "since March". */
export function yearsMeant(text: string, now = new Date()): number[] {
  const [year, month] = [now.getFullYear(), now.getMonth()]
  const out = new Set<number>()
  const all = (re: string, of: (m: RegExpMatchArray) => number | undefined): void => {
    for (const m of text.toLowerCase().matchAll(new RegExp(re, 'g'))) {
      const y = of(m)
      if (y) out.add(y)
    }
  }
  const at = (word: string): number => TIMES[word] ?? MONTHS.indexOf(word.slice(0, 3))
  const named = `(${MONTHS.join('|')}|january|february|march|april|june|july|august|sept|september|october|november|december)`
  all('\\b(this|last|next|previous|current|coming) year\\b(?! before)', (m) => year + (/last|prev/.test(m[1]) ? -1 : /next|com/.test(m[1]) ? 1 : 0))
  all('\\byear before last\\b', () => year - 2)
  all(`\\b(\\d\\d?|an?|${COUNTS.join('|')}|a couple of) years? (?:ago|back)\\b`, (m) => year - (Number(m[1]) || COUNTS.indexOf(m[1]) + 1 || (/couple/.test(m[1]) ? 2 : 1)))
  all('\\b(this|last) (?:month|week)\\b', (m) => (m[1] === 'last' && !month ? year - 1 : year))
  // "Last summer", "in March": the one that was latest. "Next May" has yet to come.
  all(`\\b(?:(this|last|next|in|since|from|until|till|by|during|of)(?: the| early| late| mid)? )(?:${named}|(${SEASONS}))\\b(?!\\.?,? (?:\\d\\d?,? )?(?:19|20)\\d\\d)`, (m) => {
    const when = at(m[2] ?? m[3])
    const next = year + (when <= month ? 1 : 0)
    if (/by|till|until/.test(m[1])) out.add(next)
    return m[1] === 'this' ? year : m[1] === 'next' ? next : year - (when > month ? 1 : 0)
  })
  return [...out]
}

/** Whether both ends of a range say their month, or that it still goes on. */
export const inMonths = (date: string): boolean => {
  const ends = endsOf(date)
  return !!ends && ends.every((e) => goesOn(e) || (/\d/.test(e) ? read(e.trim())?.month : read(`${e} 2000`)?.month) != null)
}

/** "Mar 2019 – Present" in months from start to end. */
export function span(date: string, now: Date): [number, number] | null {
  const ends = endsOf(date)
  if (!ends) return null
  const [from, to] = ends
  const end = moment(to, now)
  // "June – August 2019" says the year once.
  const start = moment(/\d/.test(from) ? from : `${from} ${to.match(new RegExp(Y))?.[0] ?? ''}`, now)
  return start !== null && end !== null && end >= start ? [start, end] : null
}

/** Whether these dates are over: "2016 – 2019", not "2021 – Present" or "Since 2022". */
export function ended(date: string, now = new Date()): boolean {
  if (goesOn(date)) return false
  const ends = endsOf(date)
  const last = moment(ends ? ends[1] : date, now)
  if (last === null) return false
  // A contract until December isn't over in June.
  if (ends && read(ends[1].trim())?.month != null) return last <= now.getFullYear() * 12 + now.getMonth()
  // One year alone may still be going on; someone who writes an end has left.
  const year = Math.floor(last / 12)
  return ends ? year <= now.getFullYear() : year < now.getFullYear()
}
