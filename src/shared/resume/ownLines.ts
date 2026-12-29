import { span } from './dates'
import { likeness } from './diff'
import { proof } from './draft'
import { unmark } from './exports'
import { kindOf } from './headings'
import { gapsIn } from './gaps'
import { extractKeywords, shownBy, type KeywordMatch } from './jd'
import { bulletLibrary } from './library'
import type { Entry, ResumeData, ResumeDoc } from './types'

/** A line of their own that would do more for this job than it does now. */
export interface Tip {
  entry: string
  /** The job it belongs to, as people say it: "Charge Nurse, Cedar Clinic". */
  where: string
  /** As it was written. */
  line: string
  /** What it shows of the post. */
  shows: string[]
  /** Where it is now: in the resume, set aside in it, or in another one, by its name. */
  now: 'here' | 'aside' | { file: string }
  /** It opens its job better than the line that does. */
  first: boolean
  /** A line of the resume that says the same in other words, and makes way for it. */
  instead?: string
}

/** One thing the post insists on, or two that it would like. */
const ENOUGH = 2
/** How much better a line has to be than the one it takes the place of. */
const CLEARLY = 1
const MOST = 3

interface Rated {
  line: string
  fit: number
  worth: number
  shows: string[]
}

const jobsIn = (data: ResumeData): Entry[] => data.sections.flatMap((s) => (s.kind === 'entries' && !s.hidden && kindOf(s.title) !== 'education' ? s.items.filter((e) => !e.hidden) : []))
const whereIs = (e: Entry): string => [e.title, e.subtitle].map((t) => unmark(t).trim()).filter(Boolean).join(', ')

/** Rates lines by what they show of the post, and by how well they prove it. */
function rater(post: string): (lines: string[]) => Rated[] {
  // Words the post merely repeats say little about a line.
  const words = new Set(extractKeywords(post).filter((k) => k.kind === 'term').map((k) => k.name))
  return (lines) => shownBy(post, lines.map(unmark)).map((f, i) => ({ line: lines[i], fit: f.worth, worth: f.worth * 1.5 + proof(unmark(lines[i])), shows: f.names.filter((x) => !words.has(x)) }))
}

const opensBetter = (a: Rated, first?: Rated): boolean => {
  if (a.fit < ENOUGH || !a.shows.length) return false
  if (!first) return true
  // A result with a hard number stays where it is read.
  if (proof(unmark(first.line)) >= 3 && proof(unmark(a.line)) < 1.5) return false
  return a.fit > first.fit && a.worth >= first.worth + CLEARLY
}

/** What to read first for this job: at most one line for each of the latest jobs, and only where it is plainly the better opening. */
export function fitFirst(data: ResumeData, post: string): Tip[] {
  if (!post.trim()) return []
  const entries = jobsIn(data).slice(0, 5)
  const lines = entries.flatMap((e) => [...e.bullets, ...(e.aside ?? [])])
  const rated = rater(post)(lines)
  let from = 0
  return entries
    .flatMap((e): Tip[] => {
      const own = rated.slice(from, (from += e.bullets.length + (e.aside?.length ?? 0)))
      const first = e.bullets.length ? own[0] : undefined
      const [best] = own
        .map((l, i) => ({ l, aside: i >= e.bullets.length }))
        .filter(({ l }) => l !== first && opensBetter(l, first))
        .sort((a, b) => b.l.worth - a.l.worth || Number(a.aside) - Number(b.aside))
      return best ? [{ entry: e.id, where: whereIs(e), line: best.l.line, shows: best.l.shows, now: best.aside ? 'aside' : 'here', first: true }] : []
    })
    .slice(0, MOST)
}

/** Whether a line was written about this very job. Another title at the same employer is another job, unless it began at the
 *  same time: what a Shift Manager did is nothing a Cashier did. */
function isAbout(e: Entry, line: string, files: { doc: ResumeDoc }[]): boolean {
  const began = (x: Entry): number | undefined => span(x.date, new Date())?.[0]
  const same = (x: Entry): boolean => whereIs(x).toLowerCase() === whereIs(e).toLowerCase() || (began(e) !== undefined && began(x) === began(e))
  return files.some(({ doc }) => doc.data.sections.some((s) => s.kind === 'entries' && s.items.some((x) => [...x.bullets, ...(x.aside ?? [])].some((t) => t.trim() === line) && same(x))))
}

const SMALL = /^(?:[a-z]{1,3}|with|from|that|this|into|over|than|their|which|while)$/
const gist = (t: string): string => (unmark(t).toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => !SMALL.test(w)).join(' ')

/**
 * Lines written before that show what the post asks for and nothing in this resume does: set aside here, or
 * in another resume under the same job. The fewest that show the most.
 */
export function written(data: ResumeData, post: string, keywords: KeywordMatch[], files: { name: string; doc: ResumeDoc }[]): Tip[] {
  const lacking = new Map(keywords.filter((k) => k.kind !== 'term' && !k.found && !k.coveredBy && !k.said).map((k) => [k.name, k.required ? 2 : 1]))
  if (!lacking.size) return []
  const entries = jobsIn(data)
  const spare = entries.flatMap((e): { e: Entry; line: string; now: Tip['now'] }[] => {
    const here = whereIs(e).toLowerCase()
    // Two jobs at one employer: each has its own lines.
    const others = entries.filter((x) => x !== e).map((x) => whereIs(x).toLowerCase())
    return [
      ...(e.aside ?? []).map((line) => ({ e, line, now: 'aside' as const })),
      ...bulletLibrary(files, e, data.basics)
        .filter((b) => b.same && (b.from.toLowerCase() === here || !others.includes(b.from.toLowerCase())))
        .filter((b) => isAbout(e, b.text, files))
        .map((b) => ({ e, line: b.text, now: { file: b.files[0] } }))
    ]
  })
  const rate = rater(post)
  const all = rate(spare.map((s) => s.line)).flatMap((r, i) => (r.shows.some((x) => lacking.has(x)) && !gapsIn(r.line).length ? [{ ...spare[i], r }] : []))
  if (!all.length) return []
  const times = new Map(keywords.map((k) => [k.name, k.hits]))
  const out: Tip[] = []
  for (let left = all; left.length && out.length < MOST; ) {
    const news = (r: Rated): string[] => r.shows.filter((x) => lacking.has(x))
    const gain = (r: Rated): number => news(r).reduce((sum, x) => sum + lacking.get(x)!, 0)
    const [best] = [...left].sort((a, b) => gain(b.r) - gain(a.r) || Number(b.now === 'aside') - Number(a.now === 'aside') || b.r.worth - a.r.worth)
    if (!gain(best.r)) break
    const own = rate(best.e.bullets)
    const twin = own.map((o) => ({ o, like: likeness(gist(o.line), gist(best.line)) })).sort((a, b) => b.like - a.like).find((x) => x.like >= 0.5)?.o
    left = left.filter((x) => x !== best)
    // In other words, and with no less to show for it than what it replaces.
    if (twin && gain(best.r) <= twin.shows.filter((x) => !best.r.shows.includes(x) && (times.get(x) ?? 0) <= 1).length * 2) continue
    out.push({ entry: best.e.id, where: whereIs(best.e), line: best.line, shows: news(best.r), now: best.now, first: !twin && opensBetter(best.r, own[0]) && own.every((o) => o.worth <= best.r.worth), ...(twin && { instead: twin.line }) })
    for (const x of news(best.r)) lacking.delete(x)
  }
  return out
}

/** The line where it does the most: in place of its twin, at the top of its job, or right below the top. */
export const putIn = (data: ResumeData, { entry, line, first, instead }: Pick<Tip, 'entry' | 'line' | 'first' | 'instead'>): ResumeData => ({
  ...data,
  sections: data.sections.map((s) => {
    if (s.kind !== 'entries') return s
    return {
      ...s,
      items: s.items.map((e) => {
        if (e.id !== entry) return e
        const at = e.bullets.indexOf(line)
        const rest = e.bullets.filter((_, i) => i !== at)
        const twin = instead === undefined ? -1 : rest.indexOf(instead)
        const { aside: had = [], ...kept } = e
        // Nothing they wrote is ever lost: the line that makes way is set aside.
        const aside = [...(at < 0 ? had.filter((l) => l !== line) : had), ...(twin < 0 ? [] : [rest[twin]])]
        const bullets = twin >= 0 ? rest.map((l, i) => (i === twin ? line : l)) : first ? [line, ...rest] : [...rest.slice(0, 1), line, ...rest.slice(1)]
        return { ...kept, bullets, ...(aside.length && { aside }) }
      })
    }
  })
})
