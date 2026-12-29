import { mentions, names, nick, saysKind, short } from './company'
import { toMarkdown } from './exports'
import { kindOf } from './headings'
import { gapsIn, GREETING, isAnybody, letterGaps, wordCount } from './letter'
import { place } from './places'
import { JOB_WORD } from './readPost'
import type { JobInfo, Letter, ResumeData } from './types'

/** Can go out as it is, however short: something is written, and nothing is left to fill in. */
export const isFinished = (l: Letter | undefined): l is Letter => !!l?.body.trim() && !gapsIn(l).length

/** Worth starting another letter from: words of their own, not an outline still to fill in. */
export const isWritten = (l: Letter | undefined): l is Letter => !!l && wordCount(letterGaps(l.body).reduce((t, g) => t.replace(g.text, ' '), l.body)) >= 40

const pattern = (name: string): string => `(?<![\\p{L}\\p{N}])${name.trim().split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+')}(?![\\p{L}\\p{N}])`

/** Whether a word takes "an": by its first letter's name when it is spelled out, as in "an RN". */
export const takesAn = (w: string): boolean => (/^[A-Z]{2,}\b/.test(w) ? /^[AEFHILMNORSX]/ : /^(?:(?!uni|use|usa|uti|uk|eu|one\b)[aeiou]|hour|hono|heir)/i).test(w)
const quiet = (t: string): string => t.replace(/\p{L}+/gu, (w) => (w === w.toUpperCase() && w.length > 1 ? w : w.toLowerCase()))

/** Where they worked and studied: the names a letter has a reason to keep. The "Google" of a Google Ads specialist, or of a
 *  certificate, is none. */
export const employersOf = (data: ResumeData): string => {
  const without = (title: string): string[] => title.split(/\s*[,|(–—@]\s*|\s+(?:-|at)\s+/).filter((t) => !/certif/i.test(t) && !JOB_WORD.test(t))
  return data.sections
    .filter((s) => !/certif|licen[sc]|award/i.test(s.title))
    .flatMap((s) => (s.kind === 'entries' ? s.items.flatMap((e) => [e.subtitle, ...without(e.title)]) : s.kind === 'list' && kindOf(s.title) ? s.items.flatMap((i) => without(i.text)) : []))
    .join('\n')
}

const wordsIn = (t: string): string[] => t.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
/** A tool they know, and not the firm behind it: "in Google Analytics", "our Salesforce", "an SAP consultant". */
function isTool(text: string, { at, said }: { at: number; said: string }, resume: string): boolean {
  const [before, after] = [text.slice(0, at), text.slice(at + said.length)]
  // The resume says it with the same words: "our bookings from Oracle".
  const [own, name] = [` ${wordsIn(resume).join(' ')} `, wordsIn(said)]
  if ([[...wordsIn(before.slice(-60)).slice(-2), ...name], [...name, ...wordsIn(after.slice(0, 60)).slice(0, 2)]].some((w) => w.length === name.length + 2 && own.includes(` ${w.join(' ')} `))) return true
  const more = after.match(/^ \p{Lu}[\p{L}\p{N}]*/u)?.[0] ?? ''
  if (more && (names(resume, said + more) || (!saysKind(more) && names(resume, more)))) return true
  // Google Analytics on the resume doesn't make Google one, too.
  if (!mentions(resume, said).some((m) => !/^ \p{Lu}/u.test(resume.slice(m.at + m.said.length)))) return false
  return (
    /\b(?:(?<!\binterest(?:ed)? )in|on|an?|my|our|using|used?|know|knew|learned|via|through|(?:work(?:ed|ing)?|experienced?|familiar) with)\s+$/i.test(before) ||
    /^\s+(?:experience|skills?|admin|consult|develop|certif|report|dashboard|data|accounts?\b)/i.test(after) ||
    (/(?:,|\band|\bor)\s+$/i.test(before) && /^\s*(?:[,.;)]|and\b|or\b|$)/i.test(after))
  )
}

/** An earlier letter as the start of one for another job, with the names changed and the address left behind.
 *  `check` is what it says about the company, which was written about the other one. */
export function reuseLetter(old: Letter, from: JobInfo | undefined, to: JobInfo, resume: string, employers = resume): { letter: Letter; check: string[] } {
  const company = to.company.trim() || '[Company]'
  const role = to.role.trim() || '[Role]'
  const [was, wasRole] = [from?.company.trim() ?? '', from?.role.trim() ?? '']
  // Somewhere they worked is named for what they did there.
  const known = !was || names(employers, short(was))
  const swap = (t: string): string => {
    if (known) return t
    let out = ''
    let from = 0
    for (const m of mentions(t, was)) {
      const { at, said } = m
      // The short name can be a town or a person they know, and any name a tool: the resume tells.
      if (names(said, short(was)) ? isTool(t, m, resume) : names(resume, said)) continue
      out += t.slice(from, at) + (names(was, said) && !names(short(was), said) ? company : short(company))
      from = at + said.length
    }
    return out + t.slice(from)
  }
  /** The role only where it is the one applied for: "As an office manager at Globex" is their past. */
  const swapRole = (t: string): string =>
    !wasRole
      ? t
      : t.replace(new RegExp(`(\\b[Aa]n? )?(${pattern(wasRole)})`, 'giu'), (all, a: string | undefined, name: string, at: number) => {
          const [before, after] = [t.slice(Math.max(0, at - 70), at + (a?.length ?? 0)), t.slice(at + all.length)]
          const asked = /^\s+(?:position|role|job|opening|opportunity|vacancy|post)\b/i.test(after) || /\b(?:appl(?:y|ying|ied)|application|interest(?:ed)?|consider(?:ed|ing)?|candidate|candidacy)\b[^.!?]*$/i.test(before) || /\bas your (?:next |new )?$/i.test(before)
          if (!asked) return all
          return `${a ? `${a[0]}${takesAn(role) ? 'n' : ''} ` : ''}${name === name.toLowerCase() && !role.startsWith('[') ? quiet(role) : role}`
        })
  const hello = swap(old.greeting)
  // A person at the other company isn't the one reading this.
  const anybody = hello !== old.greeting || isAnybody(old.greeting)
  const body = swap(swapRole(old.body))
  const about = known || !to.company.trim() ? [] : body.split(/\n+|(?<=[.!?])\s+(?=[\p{Lu}"“'(])/u).filter((s) => names(s, short(company)) && !/\b(?:appl(?:y|ying)|application|talk|discuss|speak|meet)\b/i.test(s))
  return {
    letter: { ...old, to: '', body, greeting: anybody ? hello : GREETING },
    check: about.map((s) => s.trim())
  }
}

/** Whether a letter goes along to an application at `company`: it names that one, or nobody at all. Else it was written to
 *  somebody else, whoever that was. The names of their own past are in the resume, but "at Google" is no past for knowing
 *  Google Analytics. */
export function goesAlong(letter: Letter, company: string, resume: string, employers = resume): boolean {
  const all = `${letter.to}\n${letter.greeting}\n${letter.body}`
  if (company.trim() && mentions(all, company).length) return true
  if (letter.to.trim() || !isAnybody(letter.greeting)) return false
  const had = new Set(resume.toLowerCase().match(/[\p{L}\p{N}]+/gu))
  const body = letterGaps(letter.body).reduce((t, g) => t.replace(g.text, ' '), letter.body)
  // Capitals in the middle of a sentence.
  return [...body.matchAll(/(?<=[\p{L}\p{N},;:)”"’'&–—-]\s+)\p{Lu}[\p{L}\p{N}]*/gu)].every(({ 0: w, index }) => (had.has(w.toLowerCase()) && (names(employers, w) || !/\b(?:(?<!\b(?:good|great|skilled|proficient|adept) )at|join(?:ing)?) (?:the )?$/i.test(body.slice(0, index)))) || /^(?:I|(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day|January|February|March|April|May|June|July|August|September|October|November|December|English)$/.test(w))
}

/** A company from `others` that a text names with no reason to. `known` is where a reason would be: past employers,
 *  the job post. `tools` is where it could be named for what it makes. Both are only read when a name turns up. */
function stray(text: string, job: JobInfo, others: string[], known: () => string, tools = (): string => ''): string | null {
  const own = short(job.company)
  // "Harbor House" doesn't name Harbor Foods.
  const rest = mentions(text, job.company).reduceRight((t, m) => t.slice(0, m.at) + '_'.repeat(m.said.length) + t.slice(m.at + m.said.length), text)
  let reasons: string | undefined
  for (const c of new Set(others.map(short))) {
    if (c.length < 3 || (own && (names(own, c) || names(c, own) || nick(own)?.toLowerCase() === c.toLowerCase()))) continue
    if (mentions(rest, c).some((m) => !names((reasons ??= `${known()}\n${job.post}\n${job.role}`), m.said) && !isTool(rest, m, tools()))) return c
  }
  return null
}

/** The company of another application that this letter still names: the slip nobody forgives. */
export const strayCompany = (letter: Letter, job: JobInfo, others: string[], data: ResumeData): string | null =>
  stray(`${letter.to}\n${letter.greeting}\n${letter.body}`, job, others, () => employersOf(data), () => toMarkdown(data))

/** The same slip in the resume itself, where a headline or summary was written for another job. */
export function strayInResume(data: ResumeData, job: JobInfo, others: string[]): { company: string; at: string } | null {
  const past = (): string => toMarkdown({ ...data, basics: { ...data.basics, headline: '' }, sections: data.sections.filter((s) => s.kind !== 'text') })
  const places = [{ text: data.basics.headline, at: 'basics.headline' }, ...data.sections.flatMap((s) => (s.kind === 'text' ? [{ text: s.body, at: place(s.id, 'body') }] : []))]
  for (const { text, at } of places) {
    const company = stray(text, job, others, past)
    if (company) return { company, at }
  }
  return null
}
