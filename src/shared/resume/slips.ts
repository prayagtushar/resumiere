import { kindOf } from './exports'
import { gapsIn } from './gaps'
import { bulletPlace, place } from './places'
import type { ResumeData } from './types'

/** A line of sentences in the resume, and the field it is in. */
export interface ProseLine {
  at: string
  /** The entry or section it belongs to, to name it by. */
  under: string
  text: string
  /** It tells about a job that has ended. */
  past: boolean
}

/** A line as it is, and as it should be. */
export interface LineFix {
  at: string
  under: string
  was: string
  now: string
}

/** Whether these dates are over: "2016 – 2019", not "2021 – Present" or "Since 2022". */
export function ended(date: string, now = new Date()): boolean {
  if (/\b(?:present|now|current(?:ly)?|today|ongoing|date|since|from)\b|[–—-]\s*$/i.test(date)) return false
  const years = (date.match(/(?:19|20)\d\d/g) ?? []).map(Number)
  if (!years.length) return false
  const last = years[years.length - 1]
  // One year alone may still be going on; someone who writes an end has left.
  return /\S\s*[–—-]\s*\S|\bto\b|\buntil\b/i.test(date) ? last <= now.getFullYear() : last < now.getFullYear()
}

/** The lines that are written in sentences: summaries, bullets and lists. Skills and dates are not. */
export function proseLines(data: ResumeData, now = new Date()): ProseLine[] {
  return data.sections.flatMap((s): ProseLine[] => {
    if (s.kind === 'text') return s.body.split('\n').filter((t) => t.trim()).map((text) => ({ at: place(s.id, 'body'), under: s.title, text, past: false }))
    if (s.kind === 'list') return s.items.flatMap((l, i) => (l.text.trim() ? [{ at: bulletPlace(s.id, i), under: s.title, text: l.text, past: false }] : []))
    if (s.kind !== 'entries') return []
    const work = /work|volunteer/.test(kindOf(s.title) ?? '')
    return s.items.flatMap((e) => e.bullets.flatMap((text, i) => (text.trim() ? [{ at: bulletPlace(e.id, i), under: e.title || e.subtitle || s.title, text, past: work && ended(e.date, now) }] : [])))
  })
}

/** The resume with one line put right, unless it was changed in the meantime. */
export function putLine(data: ResumeData, fix: Pick<LineFix, 'at' | 'was' | 'now'>): ResumeData {
  const [, id, field, n] = /^(.*)\.(headline|title|body|bullet)(?:\.(\d+))?$/.exec(fix.at) ?? []
  const one = (text: string): string => (text === fix.was ? fix.now : text)
  const list = <T>(all: T[], text: (x: T) => string, make: (x: T) => T): T[] => {
    // It may have moved up or down since.
    const at = all[Number(n)] !== undefined && text(all[Number(n)]) === fix.was ? Number(n) : all.findIndex((x) => text(x) === fix.was)
    return at < 0 ? all : all.map((x, i) => (i === at ? make(x) : x))
  }
  if (field === 'headline') return { ...data, basics: { ...data.basics, headline: one(data.basics.headline) } }
  return {
    ...data,
    sections: data.sections.map((s) => {
      if (s.id === id) {
        if (field === 'title') return { ...s, title: one(s.title) }
        if (s.kind === 'text') return { ...s, body: s.body.split('\n').map(one).join('\n') }
        if (s.kind === 'list') return { ...s, items: list(s.items, (l) => l.text, (l) => ({ ...l, text: fix.now })) }
      }
      if (s.kind !== 'entries') return s
      return { ...s, items: s.items.map((e) => (e.id !== id ? e : field === 'title' ? { ...e, title: one(e.title) } : { ...e, bullets: list(e.bullets, (b) => b, () => fix.now) })) }
    })
  }
}

/** Whether a word takes "an", going by its sound. */
const takesAn = (w: string): boolean => /^(?:[aeiou]|hour|honest|hono)/i.test(w) && !/^(?:uni(?![dmn])|us[aeu]|uti|ubi|uro|ura|eu|ewe|once|one(?!r)|ouija)/i.test(w)
/** "He had had enough", "so that that": twice on purpose. */
const TWICE = new Set('had that very so no more long far much many over again'.split(' '))

/** A line without the mistakes there can be no doubt about. `capitals` when the lines around it start with one. */
export function ruled(text: string, capitals: boolean): string {
  let t = text.replace(/(?<![\p{L}\p{N}’'-])(\p{L}+)\s+\1(?![\p{L}\p{N}’'-])/giu, (all, a: string) => (/\s\p{Ll}+$/u.test(all) && !TWICE.has(a.toLowerCase()) ? a : all))
  t = t.replace(/(^|\s)([Aa]n?)(\s+)(\p{L}[\p{L}’'-]*)/gu, (all, lead: string, a: string, gap: string, word: string) => {
    // "Grade A eggs". An abbreviation goes by how it is said, "an MBA" and "a SQL query", and so do an herb and an hotel.
    if ((a[0] === 'A' && lead) || /^\p{Lu}{2}|^\p{L}(?:-|$)|\p{Ll}\p{Lu}|^h(?:erb|istor|otel|abit)/u.test(word)) return all
    return `${lead}${a[0]}${takesAn(word) ? 'n' : ''}${gap}${word}`
  })
  t = t.replace(/(?<=^|[\s(“"])i(?=(?:['’](?:m|ve|d|ll))?(?:[\s,.;)”"]|$)(?!e\.))/gu, 'I')
  // "iOS", "npm" and "dbt" start small.
  return capitals ? t.replace(/^(\W*)(\p{Ll})(?=\p{Ll}*[aeiouy]\p{Ll}*(?![\p{L}\p{N}]))/u, (_m, lead: string, c: string) => lead + c.toUpperCase()) : t
}

/** How it was done, for verbs that don't just take -ed. */
export const PAST: Record<string, string> = Object.fromEntries(
  (
    'lead led|run ran|oversee oversaw|write wrote|rewrite rewrote|teach taught|build built|rebuild rebuilt|sell sold|upsell upsold|grow grew|make made|keep kept|give gave|take took|bring brought|choose chose|' +
    'speak spoke|send sent|drive drove|set set|cut cut|hold held|meet met|find found|buy bought|win won|draw drew|feed fed|spend spent|understand understood|undertake undertook|begin began|get got|go went|' +
    'put put|read read|pay paid|catch caught|deal dealt|leave left|show showed|see saw|sit sat|stand stood|troubleshoot troubleshot|sweep swept|do did|input input|' +
    // The last letter is said twice.
    'plan planned|ship shipped|stop stopped|refer referred|submit submitted|transfer transferred|control controlled|commit committed|equip equipped|map mapped|scan scanned|log logged|wrap wrapped|drop dropped|shop shopped|prep prepped|permit permitted|admit admitted|tag tagged|program programmed'
  )
    .split('|')
    .map((p) => p.split(' '))
)
/** Verbs that a line can't open with as anything else. */
const VERBS = new Set(
  (
    'achieve adapt administer advise allocate analyse analyze apply arrange assemble assess assist attend bring build calculate choose collaborate collect communicate compile complete conduct configure consult contribute ' +
    'coordinate create define deliver demonstrate determine develop diagnose distribute educate enforce ensure establish evaluate examine execute explain facilitate follow gather generate give greet grow handle help hire ' +
    'identify implement improve inform inspect inspire install instruct interact introduce investigate keep launch liaise maintain make manage motivate negotiate obtain operate optimise optimize organise organize oversee participate ' +
    'perform prepare prioritise prioritize produce promote provide publish receive recommend reconcile reduce replenish resolve respond restock retain sanitize select sell send serve solve streamline strengthen submit supervise take teach ' +
    'translate troubleshoot unload utilise utilize verify write'
  ).split(' ')
)
/** And the ones that are as often something else: "Lead engineer", "Support tickets". They are verbs before "a", "the" or a number. */
const EITHER = new Set(
  (
    'address answer assign audit balance bill book care chair check clean contact cook cover cut design direct document draft drive enter file fill focus greet guide head host interview lead load market measure mentor model ' +
    'monitor move open order own pack paint partner place plan present process program project record recruit register repair report represent research review run schedule screen set ship sort source staff stock supply support ' +
    'test tidy track train transport treat tutor update volunteer wash watch weigh welcome work'
  ).split(' ')
)
const BEFORE_A_NAME = /^(?:an?|the|our|their|his|her|its|all|each|every|both|any|new|up|out|with|this|these|those|daily|weekly|monthly|several|many|over|more|about|approximately|\W?\d)/i
/** "Help customers find and choose": what comes after isn't what the person did. */
const HELPERS = new Set('help let enable allow make ensure'.split(' '))

const base = (w: string): string | null => {
  const l = w.toLowerCase()
  return [l, l.replace(/s$/, ''), l.replace(/es$/, ''), l.replace(/ies$/, 'y')].find((x) => VERBS.has(x) || EITHER.has(x)) ?? null
}
const inPast = (verb: string): string => PAST[verb] ?? (/e$/.test(verb) ? `${verb}d` : /[^aeiou]y$/.test(verb) ? `${verb.slice(0, -1)}ied` : `${verb}ed`)
/** Whether a word is a verb here, given the word after it. */
const isVerb = (word: string, next: string, sure: boolean): boolean => {
  const b = base(word)
  if (!b) return false
  // "Plans" and "Reports" are things until something shows otherwise.
  return VERBS.has(b) || BEFORE_A_NAME.test(next) || (sure && !/s$/.test(word) && /^\p{Ll}+s\b/u.test(next)) || (/^(?:work|care|cook|act|focus|volunteer|partner)$/.test(b) && /^(?:with|for|as|on|at|in)\b/.test(next))
}
const FIRST = /^([^\p{L}]*)(\p{L}+)\**\s+(\S+)/u

/** Whether a line opens in the present tense: "Manage a team", "Provides care". `sure` when others around it do. */
const present = (text: string, sure: boolean): boolean => {
  const m = FIRST.exec(text)
  return !!m && isVerb(m[2], m[3], sure) && !(base(m[2]) !== m[2].toLowerCase() && !VERBS.has(base(m[2])!) && !BEFORE_A_NAME.test(m[3]))
}

/** "Manage a team and train new staff" as it is told of a job that has ended. Null when it isn't in the present, or
 *  can't be turned around word by word. */
export function toPast(text: string, sure = false): string | null {
  const m = FIRST.exec(text)
  if (!m || !present(text, sure)) return null
  const verb = base(m[2])!
  const said = inPast(verb)
  // "Set up the stage" reads the same either way.
  let changed = said !== m[2].toLowerCase()
  const start = m[1].length + m[2].length
  let from = start
  let out = text.slice(0, m[1].length) + (/^\p{Lu}/u.test(m[2]) ? said[0].toUpperCase() + said.slice(1) : said)
  for (const x of text.matchAll(/(?<=(?:,|;| and| &) )(\p{Ll}+)(?= (\S+))/gu)) {
    // "to plan, build and ship" stays.
    if (x.index < start || !base(x[1]) || /\b(?:to|can|will|could|must|who|that) \p{Ll}+[^.;]*$/u.test(text.slice(start, x.index))) continue
    // Better no advice than half of it: "Managed budgets and schedule staff".
    if (HELPERS.has(verb) || !isVerb(x[1], x[2], sure)) return null
    const b = base(x[1])!
    out += text.slice(from, x.index) + inPast(b)
    from = x.index + x[1].length
    changed = true
  }
  return changed ? out + text.slice(from) : null
}

const SMALL = /^\W*\p{Ll}/u
/** Whether these lines start with a capital, as most do. */
const capitals = (lines: ProseLine[]): boolean => lines.filter((l) => SMALL.test(l.text)).length * 2 < lines.length

/** What a proofreader is given for one of these lines, and what its answer goes by. */
export const plainLine = (lines: ProseLine[], text: string): string => ruled(text, capitals(lines))

/** What is wrong for certain, and what a proofreader found: `proofs` has its version of a line, or null for a line
 *  that is right. */
export function slips(lines: ProseLine[], proofs?: ReadonlyMap<string, string | null>): LineFix[] {
  const big = capitals(lines)
  return lines.flatMap(({ at, under, text }) => {
    if (gapsIn(text).length) return []
    const plain = ruled(text, big)
    const now = proofs?.get(plain) ?? plain
    return now === text ? [] : [{ at, under, was: text, now }]
  })
}

/** The lines to have proofread: as they are once the certain mistakes are out. */
export function toProofread(lines: ProseLine[]): string[] {
  const big = capitals(lines)
  return [...new Set(lines.flatMap((l) => (gapsIn(l.text).length || l.text.trim().split(/\s+/).length < 3 ? [] : [ruled(l.text, big)])))]
}

/** Lines about a job that has ended, told as if it went on. */
export function stillGoing(lines: ProseLine[]): LineFix[] {
  const past = lines.filter((l) => l.past)
  return past.flatMap(({ at, under, text }) => {
    const id = at.slice(0, at.indexOf('.bullet.'))
    const sure = past.some((l) => l.text !== text && l.at.startsWith(`${id}.`) && present(l.text, false))
    const now = toPast(text, sure)
    return now ? [{ at, under, was: text, now }] : []
  })
}
