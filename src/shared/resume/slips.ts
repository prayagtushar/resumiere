import { ended } from './dates'
import { kindOf } from './headings'
import { gapsIn } from './gaps'
import { bulletPlace, place } from './places'
import type { ResumeData } from './types'
import { isAction, PAST } from './verbs'

/** A line of sentences in the resume, and the field it is in. */
export interface ProseLine {
  at: string
  /** The entry or section it belongs to, to name it by. */
  under: string
  text: string
  /** It tells about a job that has ended. */
  past: boolean
  /** It goes on from the line before, or is a point in a list: it may start small. */
  on?: boolean
}
export const goesOnFrom = (text: string, before = ''): boolean => /^\s*[-–•*]\s/.test(text) || (!!before.trim() && !/[.!?]["”’)]*\s*$/.test(before))

/** A line as it is, and as it should be. */
export interface LineFix {
  at: string
  under: string
  was: string
  now: string
}

/** The lines that are written in sentences: summaries, bullets and lists. Skills and dates are not. */
export function proseLines(data: ResumeData, now = new Date()): ProseLine[] {
  return data.sections.flatMap((s): ProseLine[] => {
    if (s.kind === 'text') return s.body.split('\n').flatMap((text, i, all) => (text.trim() ? [{ at: place(s.id, 'body'), under: s.title, text, past: false, on: goesOnFrom(text, all[i - 1]) }] : []))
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

/** Whether a word takes "an", going by its sound: "an hour" and "an heir", but "a Udemy course" and "a union". */
const takesAn = (w: string): boolean => /^(?:[aeiouàâäéèêëîïôöùûü]|hour|honest|hono(?!lulu)|heir|hors\b)/i.test(w) && !/^(?:uni(?![dmn])|unani|us[aeu]|ut[aeio]|ubi|ur[aeiou]|uk[ru]|ud[ae]|ugan|eu|ewe|once|one(?!r)|ouija)/i.test(w)
/** Words that nobody says twice on purpose, as in "win win", "mahi mahi" and "had had enough". */
const ONCE = new Set('a an the and or of to in on at by for with from as is are was were be been it its this these our their his her my we they i'.split(' '))
const saidTwice = (w: string): boolean => ONCE.has(w.toLowerCase()) || w.length > 5
/** "de Vries", "van der Berg", "al Qasimi". */
const NAMED_SO = /^\W*(?:de|van|von|der|den|del|della|di|da|dos|la|le|al|el|bin|ter|ten)[ -](?:(?:de|der|den|la|het)[ -])?\p{Lu}/u

/** A line without the mistakes there can be no doubt about. `capitals` when the lines around it start with one. */
export function ruled(text: string, capitals: boolean): string {
  let t = text.replace(/(?<![\p{L}\p{N}’'-])(\p{L}+)\s+\1(?![\p{L}\p{N}’'-])/giu, (all, a: string) => (/\s\p{Ll}+$/u.test(all) && saidTwice(a) ? a : all))
  t = t.replace(/(^|\s)([Aa]n?)(\s+)(\p{L}[\p{L}’'-]*)/gu, (all, lead: string, a: string, gap: string, word: string) => {
    // "Grade A eggs". An abbreviation goes by how it is said, "an MBA" and "a SQL query", and so do an herb and an hotel.
    if ((a[0] === 'A' && lead) || /^\p{Lu}{2}|^\p{L}(?:-|$)|\p{Ll}\p{Lu}|^h(?:erb|istor|otel|abit)/u.test(word)) return all
    return `${lead}${a[0]}${takesAn(word) ? 'n' : ''}${gap}${word}`
  })
  // Not the one that counts, as in "(i)" and "types i and ii", and not that of "i.e.".
  if (!/\bi(?:i|ii|v)\b/.test(t)) t = t.replace(/(?<=^|[\s(“"])i(?=['’](?:m|ve|d|ll)\b|\s+(?!e\b)[\p{L}\p{N}]|[,;”"]|\.?$)/gu, 'I')
  // "iOS", "npm" and "dbt" start small.
  return capitals && !NAMED_SO.test(t) ? t.replace(/^(\W*)(\p{Ll})(?=\p{Ll}*[aeiouy]\p{Ll}*(?![\p{L}\p{N}]))/u, (_m, lead: string, c: string) => lead + c.toUpperCase()) : t
}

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
/** What comes before the thing a verb is about. */
const BEFORE_A_NAME = /^(?:(?:an?|the|our|their|his|her|its|all|each|every|both|any|new|up|out|with|this|these|those|daily|weekly|monthly|several|many|over|more|about|approximately)\b|\W?\d)/i
/** Two nouns, and nothing done: "test plans", "support tickets", "focus groups". */
const THINGS = new RegExp(
  `^(?:${
    'help desk|help (?:to|of|from|for)\\b|produce (?:department|section|manager|clerk|lead|order|aisle)|contact (?:with|cent|detail|list|point|hour)|complete (?:re|over)\\p{Ll}+|test (?:plan|case|script|suite|result|report|environment)|' +
    'design (?:system|document|review|spec|pattern|team|asset|guideline|standard)|process (?:improvement|map|flow|document|change|control)|support (?:ticket|team|request|service|call|hour|group|quer|function|plan)|' +
    'market (?:report|trend|stall|survey|price|condition|insight)|order (?:form|book|level|volume|value)|audit (?:report|file|finding|trail|committee|result|plan)|report (?:template|card|format)|record (?:book|card|store|label)|' +
    'stock (?:level|take|count|room|report|check|control|record|movement|value|transfer)|interview (?:note|panel|question|schedule|skill)|model (?:answer|home|train|car|number)|source (?:document|file|system|code)|' +
    'research (?:paper|project|report|team|grant|skill|assistant|method|proposal)|plan (?:document|change)|file (?:name|format|cabinet|server)|book (?:sale|club|fair|cover|review)|bill payment|schedule (?:change|conflict)|track record|' +
    'cover (?:letter|note|sheet|crop)|balance sheet|check (?:list|point|in)|focus group|paint (?:job|shop|booth)|screen (?:design|shot|printer)|sort code|partner (?:agenc|organi|school|compan|relation)|review (?:meeting|comment|panel|cycle)|' +
    'transport (?:link|cost|schedule|service)|repair (?:order|shop|part|manual|ticket)|supply (?:chain|order|teacher|level|room|list)|update (?:meeting|report|call)|place (?:name|setting|mat|card)|direct (?:report|sale|deposit|mail|debit)'
  })`,
  'iu'
)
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
  if (!b || THINGS.test(`${word} ${next}`)) return false
  // "Plans" and "Reports" are things until something shows otherwise.
  return VERBS.has(b) || BEFORE_A_NAME.test(next) || (sure && !/^(?:care|work|projects?|programs?|volunteer|own|staff|chair)$|s$/i.test(word) && /^\p{Ll}+s\b/u.test(next)) || (/^(?:work|care|cook|act|focus|volunteer|partner)$/.test(b) && /^(?:with|for|as|on|at|in)\b/.test(next))
}
/** "Provides" and "assists", unlike "Provide" and "assist". */
const inS = (word: string): boolean => (base(word) ? word.toLowerCase() !== base(word) : /[^s]s$/.test(word))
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
    if (x.index < start || /\b(?:to|can|will|could|must|who|that|which|they|we|he|she|you) \p{Ll}+[^.;]*$/u.test(text.slice(start, x.index))) continue
    // "Maintain records, files and reports": as verbs both would end the same way.
    if (inS(x[1]) !== inS(m[2]) || (!base(x[1]) && (/(?:ed|ing)$/.test(x[1]) || !isAction(x[1])))) continue
    // Better no advice than half of it: "Managed budgets and schedule staff", "Prepared sauces, chop vegetables".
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
export const plainLine = (lines: ProseLine[], text: string): string => ruled(text, capitals(lines) && !lines.find((l) => l.text === text)?.on)

/** What is wrong for certain, and what a proofreader found: `proofs` has its version of a line, or null for a line
 *  that is right. */
export function slips(lines: ProseLine[], proofs?: ReadonlyMap<string, string | null>): LineFix[] {
  const big = capitals(lines)
  return lines.flatMap(({ at, under, text, on }) => {
    if (gapsIn(text).length) return []
    const plain = ruled(text, big && !on)
    const now = proofs?.get(plain) ?? plain
    return now === text ? [] : [{ at, under, was: text, now }]
  })
}

/** The lines to have proofread: as they are once the certain mistakes are out. */
export function toProofread(lines: ProseLine[]): string[] {
  const big = capitals(lines)
  return [...new Set(lines.flatMap((l) => (gapsIn(l.text).length || l.text.trim().split(/\s+/).length < 3 ? [] : [ruled(l.text, big && !l.on)])))]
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
