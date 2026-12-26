import { common } from './diff'
import { SKILLS } from './jd'

/**
 * The language model on the Mac proofreads a line well, but it can't leave a line alone: along with "guests was"
 * it changes "gave" to "administered" and "Organised" to "Organized". So its answer is only taken as a hint, and
 * what gets through here are the changes that put something right: another form of the same word, a word that is
 * easily mixed up with it, a slip of the keyboard, a word that is there twice or that is missing.
 */

const MARKS = /\]\([^)\s]*\)|\*+|[[\]]/g
/** The word in a token, without marks and punctuation: "**was**," is "was". */
const core = (token: string): string => token.replace(MARKS, '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}+#]+$/gu, '')

const groups = (text: string): Set<string>[] => text.split('\n').map((l) => new Set(l.trim().split(' ')))
/** Forms of one verb that share no beginning. */
const VERBS = groups(`is are am was were be been being
has have had having
do does did done doing
lead led
build built
send sent
spend spent
lend lent
make made
give gave given
take took taken
write wrote written
run ran
meet met`)
/** Words that are taken for one another, and the small ones that must agree with the rest of the sentence. */
const MIXED_UP = groups(`there their they're
your you're
its it's
then than
to too two
of off
a an
this these
that those
i me my mine
we us our
he him his
they them their
who whom whose
affect effect
affects effects
lose loose
losing loosing
advice advise
principal principle
manger manager
mangers managers
personal personnel
costumer customer
costumers customers
complement compliment
passed past
weather whether
accept except
quite quiet
where were
which witch
patience patients
role roll
roles rolls
stationary stationery
everyday every
fewer less
sale sell
sales sells
health heath
form from
trough through
though through
thought through
think thing
breath breathe
ensure insure
ensured insured
assure ensure
council counsel
councils counsels
waist waste
site sight
cite site
bare bear
brake break
buy by
hear here
know no
new knew
peace piece
threw through
wait weight
week weak
won one`)

const IRREGULAR: Record<string, string> = Object.fromEntries(
  `began begin|begun begin|bought buy|brought bring|broke break|broken break|built build|came come|caught catch|chose choose|chosen choose|cut cut|dealt deal|did do|done do|drew draw|drawn draw|
drove drive|driven drive|fed feed|felt feel|fought fight|found find|gave give|given give|got get|grew grow|grown grow|heard hear|held hold|kept keep|knew know|known know|laid lay|led lead|left leave|lost lose|made make|
met meet|paid pay|put put|ran run|rebuilt rebuild|rose rise|said say|sang sing|sat sit|saw see|seen see|sent send|set set|shot shoot|showed show|shown show|sold sell|spent spend|spoke speak|spoken speak|stood stand|
swept sweep|taken take|taught teach|thought think|told tell|took take|understood understand|undertook undertake|undertaken undertake|upsold upsell|went go|gone go|won win|wore wear|wrote write|written write|people person`
    .split('|')
    .map((p) => p.trim().split(' '))
)
/** What the forms of one word have in common: "schedules", "scheduling" and "scheduled" are all "schedul". */
export function stem(word: string): string {
  const said = word.toLowerCase().replace(/['’]s$/, '')
  // "peoples" and "keeped" are endings on a word that doesn't take them.
  const w = IRREGULAR[said] ?? IRREGULAR[said.replace(/s$/, '')] ?? said
  const cut = w.length > 4 ? w.replace(/(?:ies|ied)$/, 'y').replace(/(?:ing|edly|ed|es|s|ly)$/, '') : w.replace(/s$/, '')
  return cut.replace(/([b-df-hj-km-rtv-z])\1$/, '$1').replace(/e$/, '')
}

/** One spelling for both sides of the Atlantic: neither is a mistake. */
const plain = (w: string): string =>
  w
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/(?<=\p{L}{3})is(?=(?:e|ed|es|er|ers|ing|ation|ations|ational)$)/u, 'iz')
    .replace(/ys(?=(?:e|ed|es|ing)$)/, 'yz')
    .replace(/our(?=$|s$|ed$|ing$|al$|able$|ful$|ite)/, 'or')
    .replace(/(?<=\p{L}{2}[bt])re(?=s?$)/u, 'er')
    .replace(/ll(?=(?:ed|ing|er|ers|or|ors|ment|ments)$)/, 'l')
    .replace(/^(enrol|fulfil|instal|skil)l(?=$|s$|ful)/, '$1')
    .replace(/ogue(?=s?$)/, 'og')
    .replace(/(?<=licen|defen|offen|practi)[cs](?=e|ing)/, 's')
    .replace(/programme/, 'program')
    .replace(/cheque/, 'check')
    .replace(/grey/, 'gray')
    .replace(/(?<=judg|acknowledg)e(?=ment)/, '')
    .replace(/(?<=ag)e(?=ing$)/, '')
    .replace(/(?<=learn|spel|spell|burn|dream|lean)(?:t|ed)$/, 't')
    .replace(/^(whil|among|amid)st$/, (_m, a: string) => (a === 'whil' ? 'while' : a))
    .replace(/(?<=ward)s$/, '')
    .replace(/^maths$/, 'math')
    .replace(/^mum$/, 'mom')
    .replace(/ae(?=[dsmn])|oe(?=[dsu])/, 'e')
    .replace(/orientated/, 'oriented')

/** How many letters to change, add, drop or swap to get from one to the other. */
export function apart(a: string, b: string): number {
  let before: number[] = []
  let last = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      const swap = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? before[j - 2] + 1 : Infinity
      row.push(Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), swap))
    }
    before = last
    last = row
  }
  return last[b.length]
}

const NAMES = new Set([
  ...SKILLS.map((s) => s.name).filter((n) => /\p{Lu}/u.test(n)),
  ...'English Spanish French German Italian Portuguese Chinese Mandarin Cantonese Arabic Hindi Urdu Japanese Korean Russian Polish Dutch Vietnamese Tagalog American British Canadian European Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February April June July August September October November December Christmas'.split(' ')
])

/** Whether one word was a mistake for the other, not another way to say it. */
function mistake(was: string, now: string, first: boolean): boolean {
  if (/\d/.test(was + now)) return false
  // "excel" and "spanish" have a capital; which other words do is up to the person.
  if (was.toLowerCase() === now.toLowerCase()) return NAMES.has(now) || (was === 'i' && now === 'I')
  // Hyphens are a matter of taste: "follow-up".
  if (was.replace(/-/g, '').toLowerCase() === now.replace(/-/g, '').toLowerCase()) return false
  const [a, b] = [was, now].map((w) => w.toLowerCase().replace(/’/g, "'"))
  if (plain(a) === plain(b)) return false
  // A capital in the middle of a sentence, or of a word, makes it a name.
  if (/\p{L}\p{Lu}/u.test(was + ' ' + now) || (!first && /^\p{Lu}/u.test(was))) return false
  const past = IRREGULAR[b]
  // "Keeped", "cutted": no such word.
  if (/ed$/.test(a) && past && stem(a) === stem(b)) return true
  if (MIXED_UP.some((g) => g.has(a) && g.has(b))) return true
  // Whether a line opens with "Lead" or "Led" depends on the job, not on the sentence.
  if (stem(a) === stem(b) || VERBS.some((g) => g.has(a) && g.has(b))) return !first
  const long = Math.max(a.length, b.length)
  return long > 3 && a[0] === b[0] && apart(a, b) <= (long < 6 ? 1 : long < 11 ? 2 : 3)
}

/** Small words that are left out by accident. "A", "the" and "and" aren't among them: resumes do without. */
const MISSING = new Set('to of for in on at with by from be been'.split(' '))
/** And the ones that are too many: "per a day", "discussed about", "more better". */
const STRAY = new Set('a an more to of about been'.split(' '))

/** The line with only its mistakes put right, or null when it has none. */
export function mend(line: string, proofread: string): string | null {
  const parts = line.split(/(\s+)/)
  const words = (list: string[]): { at: number; word: string }[] => list.flatMap((t, at) => (core(t) ? [{ at, word: core(t) }] : []))
  const old = words(parts)
  const now = words(proofread.split(/(\s+)/)).map((w) => w.word)
  // Something else came back, or a word has marks inside it.
  if (!old.length || now.length > old.length * 1.5 + 2 || old.some((w) => !parts[w.at].includes(w.word))) return null
  const out = [...parts]
  /** What stands before and after the word in its token: marks and punctuation. */
  const around = (n: number): [string, string] => {
    const from = parts[old[n].at].indexOf(old[n].word)
    return [parts[old[n].at].slice(0, from), parts[old[n].at].slice(from + old[n].word.length)]
  }
  const swap = (n: number, word: string): void => {
    const [lead, tail] = around(n)
    out[old[n].at] = lead + word + tail
  }
  const drop = (n: number): void => {
    const [lead, tail] = around(n)
    out[old[n].at] = ''
    out[old[n].at + (n ? -1 : 1)] = ''
    // They stay when the word goes: "the the," is "the,".
    if (n) out[old[n - 1].at] += tail
    if (old[n + 1]) out[old[n + 1].at] = lead + out[old[n + 1].at]
  }
  let changed = false
  const change = (did: () => void): void => {
    did()
    changed = true
  }
  let i = 0
  let j = 0
  const same = common(old.map((w) => w.word), now, (a, b) => a === b)
  for (const [x, y] of [...same, [old.length, now.length] as [number, number]]) {
    const cut = old.slice(i, x).map((w) => w.word)
    const put = now.slice(j, y)
    const from = i
    if (cut.length && cut.length === put.length) cut.forEach((w, k) => mistake(w, put[k], from + k === 0) && change(() => swap(from + k, put[k])))
    else if (cut.length && put.length && cut.join('').toLowerCase() === put.join('').toLowerCase()) {
      // "upto", "alot": the space was missing, or was one too many.
      change(() => {
        swap(from, put.join(' '))
        for (let k = 1; k < cut.length; k++) drop(from + k)
      })
    } else if (cut.length === 1 && !put.length) {
      const twice = [old[from - 1]?.word, old[from + 1]?.word].some((w) => w?.toLowerCase() === cut[0].toLowerCase())
      if (twice || (from > 0 && STRAY.has(cut[0]))) change(() => drop(from))
    } else if (!cut.length && put.length === 1 && from > 0 && MISSING.has(put[0])) change(() => void (out[old[from - 1].at] += ` ${put[0]}`))
    i = x + 1
    j = y + 1
  }
  const made = out.join('').trim()
  return changed && made !== line ? made : null
}
