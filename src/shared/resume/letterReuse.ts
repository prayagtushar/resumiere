import { mentions, names, nick, oneFirm, oneTitle, plainly, saysKind, short } from './company'
import { toMarkdown } from './exports'
import { kindOf } from './headings'
import { emptyJob } from './job'
import { gapsIn, GREETING, isAnybody, letterGaps, wordCount } from './letter'
import { place } from './places'
import { JOB_WORD, readPost } from './readPost'
import type { JobInfo, Letter, ResumeData, ResumeDoc } from './types'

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

/** What they did and know, without the headline and the summary: those are written for one job, and name it. */
export const pastOf = (data: ResumeData): string => toMarkdown({ ...data, basics: { ...data.basics, headline: '' }, sections: data.sections.filter((s) => s.kind !== 'text') })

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

/** "My mentor Morgan Lee", and not the firm that is called Morgan. */
const isSomebody = (text: string, { at, said }: { at: number; said: string }): boolean =>
  !/\s/.test(said) && /\b(?:mentor|manager|supervisor|boss|colleague|friend|teacher|professor|coach|director|Mr|Ms|Mrs|Dr)\.?,? $/i.test(text.slice(0, at)) && /^ \p{Lu}\p{Ll}+/u.test(text.slice(at + said.length)) && !saysKind(text.slice(at + said.length).match(/^ (\S+)/)![1])

/** Whether a sentence is about the job of that title: "As an office manager at Globex" is their past. */
const isAsked = (text: string, at: number, end: number): boolean =>
  /^\s+(?:position|role|job|opening|opportunity|vacancy|post)\b/i.test(text.slice(end)) || /\b(?:appl(?:y|ying|ied)|application|interest(?:ed)?|consider(?:ed|ing)?|candidate|candidacy)\b[^.!?]*$/i.test(text.slice(Math.max(0, at - 70), at)) || /\bas your (?:next |new )?$/i.test(text.slice(Math.max(0, at - 70), at))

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
      if (isSomebody(t, m) || (names(said, short(was)) ? isTool(t, m, resume) : names(resume, said))) continue
      out += t.slice(from, at) + (names(was, said) && !names(short(was), said) ? company : short(company))
      from = at + said.length
    }
    return out + t.slice(from)
  }
  /** The role only where it is the one applied for. */
  const swapRole = (t: string): string =>
    !wasRole
      ? t
      : t.replace(new RegExp(`(\\b[Aa]n? )?(${pattern(wasRole)})`, 'giu'), (all, a: string | undefined, name: string, at: number) => {
          if (!isAsked(t, at + (a?.length ?? 0), at + all.length)) return all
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

/** An answer for one form, to be kept for others: whom it was written to stands open. */
export const forAnyForm = (say: string, job: Pick<JobInfo, 'company' | 'role'>, resume: string): string =>
  reuseLetter({ to: '', greeting: '', body: say, closing: '' }, { ...emptyJob(), ...job }, emptyJob(), resume).letter.body
/** A kept answer with the names of the job that this form is for. */
export function forThisForm(say: string, { company, role }: Pick<JobInfo, 'company' | 'role'>): string {
  const [firm, title] = [company.trim(), role.trim()]
  const named = firm ? say.replace(/\[company\]/gi, () => firm) : say
  return title ? named.replace(/(?:\b(a)n? )?\[role\]/gi, (_, a?: string) => `${a ? `${a}${takesAn(title) ? 'n' : ''} ` : ''}${title}`) : named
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
function stray(text: string, job: Pick<JobInfo, 'company' | 'role' | 'post'>, others: string[], known: () => string, tools = (): string => ''): string | null {
  const own = short(job.company)
  let by: string | undefined
  // "Harbor House" doesn't name Harbor Foods.
  const rest = mentions(text, job.company).reduceRight((t, m) => t.slice(0, m.at) + '_'.repeat(m.said.length) + t.slice(m.at + m.said.length), text)
  let reasons: string | undefined
  for (const c of new Set(others.map(short))) {
    if ((c.length < 3 && !isInitials(c)) || (own && (names(own, c) || names(c, own) || nick(own)?.toLowerCase() === c.toLowerCase()))) continue
    // A post they left there from the last job is no reason to name that one.
    const post = (): string => (oneFirm((by ??= readPost(job.post).company), c) ? '' : job.post)
    if (mentions(rest, c).some((m) => !isSomebody(rest, m) && !names((reasons ??= known()), m.said) && !names(`${post()}\n${job.role}`, m.said) && !isTool(rest, m, tools()))) return c
  }
  return null
}
/** "HP" and "EY" are firms. "IT", "HR" and "NY" in a letter aren't. */
const isInitials = (c: string): boolean => /^(?=.*[A-Z])[A-Z\d]{2}$/.test(c) && !/^(?:IT|HR|PR|QA|UX|UI|AI|ML|BI|PM|AM|VP|MD|TV|PC|OK|ID|CV|RN|PT|OT|BA|BS|MA|MS|UK|US|EU|UN|NY|CA|TX|LA|DC|NJ|MA|WA|OR|GA|FL|IL|PA|OH|NC|VA|AZ|CO|MN)$/.test(c)

/** The company of another application that this letter still names: the slip nobody forgives. */
export const strayCompany = (letter: Letter, job: JobInfo, others: string[], data: ResumeData): string | null =>
  strayIn(`${letter.to}\n${letter.greeting}\n${letter.body}`, { job, others, data })
/** The same for an answer they keep for online forms. */
export const strayIn = (text: string, { job, others, data }: { job: Pick<JobInfo, 'company' | 'role' | 'post'>; others: string[]; data: ResumeData }): string | null =>
  stray(text, job, others, () => employersOf(data), () => pastOf(data))

/** A job that a resume was for before, and whom its letter was written to then. */
export interface Former extends Pick<JobInfo, 'company' | 'role'> {
  hello?: string
  to?: string
  /** The email addresses in its notes and over its letter. */
  mails?: string[]
}
const MAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g
/** That job, to be kept once the resume is for another one. What was there from a job before it isn't its own. */
export function formerOf(job: JobInfo, letter: Letter | undefined, before: Former[]): Former {
  const elsewhere = before.filter((j) => !oneFirm(j.company, job.company))
  const [hello, to] = [letter?.greeting.trim() ?? '', letter?.to.trim() ?? '']
  const mails = [...new Set(`${job.notes} ${to}`.match(MAIL) ?? [])].filter((m) => !elsewhere.some((j) => j.mails?.includes(m)))
  return {
    company: job.company.trim(),
    role: job.role.trim(),
    ...(hello && !isAnybody(hello) && !letterGaps(hello).length && !elsewhere.some((j) => j.hello === hello) && { hello }),
    ...(to && !letterGaps(to).length && !elsewhere.some((j) => j.to === to) && { to }),
    ...(mails.length > 0 && { mails })
  }
}
/** Those at another employer than the one it is for now. */
const elsewhere = (former: Former[], job: JobInfo | undefined): Former[] => former.filter((j) => j.company.trim() && !oneFirm(j.company, job?.company ?? ''))

/** What a letter still has from another job. */
export interface Slip {
  /** "names Harbor Dental", "greets Ms. Ruiz", "applies for Office Manager" */
  says: string
  /** The words it does that with. */
  words: string
  about: 'company' | 'person' | 'role'
  from: Former
  /** This one was for it before; otherwise it is another application. */
  before: boolean
}
export function slipIn(letter: Letter, job: JobInfo, former: Former[], others: Former[], data: ResumeData): Slip | null {
  const all = [...former, ...others]
  const company = strayCompany(letter, job, all.map((j) => j.company), data)
  if (company) {
    const from = all.find((j) => short(j.company) === company)!
    return { says: `names ${from.company.trim()}`, words: company, about: 'company', from, before: former.includes(from) }
  }
  const [hello, to] = [letter.greeting.trim(), letter.to.trim()]
  const there = elsewhere(former, job)
  const greeted = there.find((j) => j.hello && j.hello === hello)
  if (greeted) return { says: `greets ${hello.replace(/^(?:dear|hello|hi)\s+/i, '').replace(/[\s,:!.]+$/, '')}`, words: hello, about: 'person', from: greeted, before: true }
  const sent = there.find((j) => j.to && j.to === to)
  if (sent) return { says: `is addressed to ${to.split('\n')[0].replace(/[\s,]+$/, '')}`, words: to.split('\n')[0], about: 'person', from: sent, before: true }
  const role = former.find((j) => appliesFor(letter.body, j.role, job.role))
  return role ? { says: `applies for ${role.role.trim()}`, words: role.role.trim(), about: 'role', from: role, before: true } : null
}
/** Whether it still asks for a job by the title that one had before. */
function appliesFor(body: string, was: string, now: string): boolean {
  if (!was.trim() || !now.trim() || oneTitle(was, now)) return false
  // "Office Manager" in "Senior Office Manager" is the one it is for now.
  const own = [...body.matchAll(new RegExp(pattern(now), 'giu'))].map((m) => [m.index, m.index + m[0].length])
  return [...body.matchAll(new RegExp(pattern(was), 'giu'))].some((m) => !own.some(([a, b]) => m.index >= a && m.index + m[0].length <= b) && isAsked(body, m.index, m.index + m[0].length))
}

/** A letter that stays where it is, with the names of the job that is for now. Whom it is addressed to stays too, unless
 *  that is somebody from there. */
export function renamed(letter: Letter, slip: Slip, former: Former[], job: JobInfo, data: ResumeData): { letter: Letter; check: string[] } {
  const all = [slip.from, ...former.filter((j) => j !== slip.from)]
  let [body, check] = [letter.body, [] as string[]]
  for (const was of all) ({ letter: { body }, check } = reuseLetter({ ...letter, body }, { ...emptyJob(), ...was }, job, pastOf(data), employersOf(data)))
  const there = elsewhere(all, job)
  const theirs = there.some((j) => j.to === letter.to.trim() || mentions(letter.to, j.company).length > 0)
  const hello = there.reduce((t, j) => reuseLetter({ ...letter, greeting: t }, { ...emptyJob(), ...j }, job, '', '').letter.greeting, letter.greeting)
  // "Ms. Ruiz" of "Ana Ruiz, Cedar Clinic" goes with her address.
  const person = plainly(letter.greeting).split(' ').at(-1)!
  const greeted = there.some((j) => j.hello === letter.greeting.trim()) || (theirs && !isAnybody(letter.greeting) && ` ${plainly(letter.to)} `.includes(` ${person} `))
  return { letter: { ...letter, body, to: theirs ? '' : letter.to, greeting: greeted ? GREETING : isAnybody(letter.greeting) || there.some((j) => mentions(letter.greeting, j.company).length > 0) ? hello : letter.greeting }, check }
}

/** The resume for a message about its job, without the people at an employer it was for before. What a finished letter says
 *  stays: it has been asked about. */
export function withoutFormer(doc: ResumeDoc, former: Former[]): ResumeDoc {
  const there = elsewhere(former, doc.job)
  if (!there.length) return doc
  const mails = there.flatMap((j) => j.mails ?? [])
  const without = (t: string): string => t.replace(MAIL, (m) => (mails.includes(m) ? '' : m))
  const { job, letter } = doc
  const greeting = letter && !(isFinished(letter) as boolean) && there.some((j) => j.hello === letter.greeting.trim()) ? GREETING : (letter?.greeting ?? '')
  return { ...doc, ...(job && { job: { ...job, notes: without(job.notes) } }), ...(letter && { letter: { ...letter, to: without(letter.to), greeting } }) }
}

/** The same slip in the resume itself, where a headline or summary was written for another job. */
export function strayInResume(data: ResumeData, job: JobInfo, others: string[]): { company: string; at: string } | null {
  const places = [{ text: data.basics.headline, at: 'basics.headline' }, ...data.sections.flatMap((s) => (s.kind === 'text' ? [{ text: s.body, at: place(s.id, 'body') }] : []))]
  for (const { text, at } of places) {
    const company = stray(text, job, others, () => pastOf(data))
    if (company) return { company, at }
  }
  return null
}
