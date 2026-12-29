/** Days and hours as people type them. */

export const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
export const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\b\\.?'

const WEEK = 'sun mon tue wed thu fri sat'.split(' ')
const WEEKDAY = '(sun|mon|tue|wed|thu|fri|sat)(?:day|s|sday|nesday|r|rs|rsday|urday)?\\b\\.?'
const COUNT = 'a one two three four five six seven eight nine ten'.split(' ')
const NAME = MONTH.replace('(', '(?<n>')
const YEAR = "(?:[-/. '’]*(?<y>20\\d\\d|\\d\\d))?$"
const DATES = [new RegExp(`^${NAME}[- ]?(?<d>\\d\\d?)(?!\\d)${YEAR}`), new RegExp(`^(?<d>\\d\\d?)[- ]?${NAME}${YEAR}`), new RegExp(`^(?<a>\\d\\d?)[-/. ](?<b>\\d\\d?)${YEAR}`), /^(?<a>\d\d)(?<b>\d\d)(?<y>20\d\d|\d\d)?$/]
const FROM_NOW = new Map([['today', 0], ['tomorrow', 1], ['tmrw', 1], ['tmr', 1], ['day after tomorrow', 2], ['yesterday', -1]])

const pad = (n: number): string => String(n).padStart(2, '0')
/** As the files have it; empty where there is no such day. */
const day = (y: number, m: number, d: number): string => ((at) => (at.getMonth() === m - 1 && at.getDate() === d ? `${y}-${pad(m)}-${pad(d)}` : ''))(new Date(y, m - 1, d))

/**
 * The day in "12/29", "Dec 29", "29 December 2026", "Friday", "tomorrow", "in two weeks" or "1229", as YYYY-MM-DD. Empty where it
 * says none. Without a year it is the next one, or one just gone; `past` takes the last there was. `dayFirst` settles 3/4.
 */
export function readDay(text: string, dayFirst = false, past = false, now = new Date()): string {
  const plus = (n: number): string => ((at) => day(at.getFullYear(), at.getMonth() + 1, at.getDate()))(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n))
  const nearest = (days: string[], gone: number): string => ((all) => (past ? all.filter((d) => d <= plus(0)).pop() : all.find((d) => d >= plus(-gone))) ?? '')(days.filter(Boolean))
  const said = text.toLowerCase().replace(/[,\s]+/g, ' ').replace(/\b(?:on|by|the|of) /g, '').replace(/([a-z]\.?)(\d)/g, '$1 $2').trim()

  const words = FROM_NOW.get(said)
  if (words !== undefined) return plus(words)
  const later = said.match(/^(?:in )?(\d{1,3}|[a-z]+) (day|week)s?( ago)?$/)
  if (later) {
    const n = Number(later[1]) || COUNT.indexOf(later[1]) || 1
    return n < 0 ? '' : plus(n * (later[2] === 'week' ? 7 : 1) * (later[3] ? -1 : 1))
  }
  const week = said.match(new RegExp(`^(?:(next|last|this) )?${WEEKDAY}$`))
  if (week) {
    const [from, to] = [now.getDay(), WEEK.indexOf(week[2])]
    if (week[1] === 'last' || (past && week[1] !== 'next')) return plus(-((from - to + 7) % 7 || 7))
    // Next Friday is the one of next week. A week starts on Monday where the day comes before the month.
    const start = dayFirst ? 6 : 0
    return plus(week[1] === 'next' ? 7 - ((from + start) % 7) + ((to + start) % 7) : (to - from + 7) % 7 || 7)
  }

  // "Tue 12/29": the date is what counts.
  const date = said.replace(new RegExp(`^${WEEKDAY} `), '')
  const only = date.match(/^(\d{1,2})(?:st|nd|rd|th)$/)
  if (only) return nearest([-1, 0, 1, 2].map((n) => new Date(now.getFullYear(), now.getMonth() + n, 1)).map((at) => day(at.getFullYear(), at.getMonth() + 1, Number(only[1]))), 0)

  const plain = date.replace(/(\d)(?:st|nd|rd|th)\b/, '$1')
  const whole = plain.match(/^(20\d\d)([-/.]?)(\d\d?)\2(\d\d?)$/)
  const iso = whole && (whole[2] || plain.length === 8) ? day(Number(whole[1]), Number(whole[3]), Number(whole[4])) : ''
  if (iso) return iso
  const g = DATES.map((re) => plain.match(re)?.groups).find((x) => x)
  if (!g) return ''
  let [m, d] = g.n ? [MONTHS.indexOf(g.n.slice(0, 3)) + 1, Number(g.d)] : dayFirst ? [Number(g.b), Number(g.a)] : [Number(g.a), Number(g.b)]
  // 29/12 can only be read one way.
  if (!g.n && m > 12) [m, d] = [d, m]
  let y = Number(g.y ?? 0)
  if (!y) return nearest([-1, 0, 1].map((n) => day(now.getFullYear() + n, m, d)), 60)
  // "12/29/20" is on its way to 2026.
  if (y < 100) y = Math.abs(2000 + y - now.getFullYear()) < 2 ? 2000 + y : 0
  return y ? day(y, m, d) : ''
}

/**
 * The time in "2:30", "2.30 pm", "230p", "14:30", "noon" or "10–11", as HH:MM. Empty where it says none. Without AM or PM it is
 * the one within a working day: 9 is in the morning, 2 in the afternoon.
 */
export function readTime(text: string): string {
  const whole = text.toLowerCase().replace(/\s+/g, '').replace(/^(?:at|from)/, '')
  const [, first = whole, end = ''] = whole.match(/^(\d.*?)(?:[-–—]|to|until)(\d.*)$/) ?? []
  // "7-8 pm" is all in the evening, "11-1 pm" isn't.
  const half = /\d$/.test(first) && end.match(/\d([ap])\.?(?:m\.?)?$/)?.[1]
  if (half) {
    const [same, other] = [half, half === 'p' ? 'a' : 'p'].map((x) => readTime(first + x))
    return same && same > readTime(end) ? other : same
  }
  const said = first
  if (/^(?:12)?(?:noon|midday)$/.test(said)) return '12:00'
  const m = said.match(/^(\d\d??)(?:[:.h]?([0-5]\d))?(?:([ap])\.?(?:m\.?)?|h|hrs?|o['’]?clock)?$/)
  const h = Number(m?.[1] ?? 24)
  if (!m || h > 23) return ''
  const afternoon = m[3] ? m[3] === 'p' : h < 7 || h === 12
  return `${pad(h > 12 || (!h && !m[3]) ? h : (h % 12) + (afternoon ? 12 : 0))}:${m[2] ?? '00'}`
}

/** 14:30 as it is written there: "2:30 PM", or "14:30". */
export const clock = (time: string, a4 = false): string => {
  const [h, m] = time.split(':')
  return !m || a4 ? time : `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? 'AM' : 'PM'}`
}
