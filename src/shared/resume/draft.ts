import { endsOf, goesOn, moment, span } from './dates'
import { aiText, jobsIn, unmark } from './exports'
import { kindOf } from './headings'
import { forLetter, howToApply } from './howToApply'
import { gapsIn } from './gaps'
import { jobLike } from './ideas'
import { matchJob, shownBy, SKILLS, skillsLeftOut } from './jd'
import { letterOutline } from './letter'
import { takesAn } from './letterReuse'
import { calmWords, oneStop } from './name'
import { hasNumber, opensWithVerb, WEAK } from './score'
import { clean, visible } from './templates/common'
import { RARER_TITLE_WORDS, TITLE_WORDS } from './titles'
import type { Entry, JobInfo, ResumeData, Section } from './types'

/** Months spent in these jobs, two at once counted once. The month someone left was one of work too: "Jun 2020 – Aug 2020" is three. */
export function monthsIn(jobs: Entry[], now: Date): number {
  const spans = jobs.flatMap((e): [number, number][] => {
    const s = span(e.date, now)
    return s ? [[s[0], goesOn(e.date) ? s[1] : s[1] + 1]] : []
  })
  let months = 0
  let until = 0
  for (const [a, b] of spans.sort((x, y) => x[0] - y[0])) {
    months += Math.max(0, b - Math.max(a, until))
    until = Math.max(until, b)
  }
  return months
}

/** Years spent in jobs like the first one. */
export function yearsLike(jobs: Entry[], now = new Date()): number {
  const same = jobLike(jobs[0]?.title ?? '')?.name
  return Math.floor(monthsIn(jobs.filter((e, i) => !i || (same && jobLike(e.title)?.name === same)), now) / 12)
}

/** Languages people speak. "React Native" isn't one, and neither is conversational design. */
export const SPOKEN = /\b(?:english|spanish|french|german|italian|portuguese|mandarin|cantonese|chinese|arabic|hindi|urdu|japanese|korean|russian|polish|dutch|vietnamese|tagalog|marathi|tamil|telugu|kannada|malayalam|gujarati|punjabi|bengali|odia|sign language|bilingual|(?:native|fluent|conversational) (?:in|speaker|level))\b/i
/** Lists that are made like skills but aren't: "Interests: distance running", "Licenses: RN". */
const NOT_SKILLS = /interest|hobb|activit|award|hono[u]?r|licen[cs]e|certif|membership|personal|coursework/i
const LEVEL = /^(?:(?:highly |very )?(?:advanced|intermediate|proficient|basic|expert|experienced|skilled|strong)(?: (?:in|with|at|knowledge of|user of))? )+/i
const EVERYDAY = new Set(SKILLS.map((s) => s.name).filter((n) => !/\p{Lu}/u.test(n)))
/** A skill as it is written inside a sentence: "Patient assessment" and "Scheduling" only had a capital because they came first. */
const inside = (skill: string): string =>
  EVERYDAY.has(skill.toLowerCase()) || /^\p{Lu}\p{Ll}+(?:ing|tion|sion|ment|ance|ence)$|^\p{Lu}\p{Ll}+(?: (?:and |or )?\p{Ll}+)+$/u.test(skill) ? skill[0].toLowerCase() + skill.slice(1) : skill

/** Three skills, or as many as asked for, one from each group while there are groups to take from. */
function topSkills(sections: Section[], most = 3): string[] {
  const rows = sections
    .flatMap((s) => (s.kind === 'skills' && !NOT_SKILLS.test(s.title) ? s.items.filter((r) => !NOT_SKILLS.test(r.label)) : []))
    .map((r) => unmark(r.value.trim() ? r.value : r.label).split(/[,;•·|]\s*(?![^(]*\))/).map((x) => x.replace(/\s*\([^)]*\)/g, '').replace(LEVEL, '').trim()).filter((x) => x && x.length < 32 && !SPOKEN.test(x)))
  const out: string[] = []
  for (let n = 0; n < most; n++) for (const r of rows) if (r[n] && !out.includes(r[n])) out.push(r[n])
  return out.slice(0, most)
}

export const and = (list: string[]): string => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : (list[0] ?? ''))

/** What was done and is over, as a sentence can say it: "Cut costs 12%", not "Manage a team of 6". */
const DID = /^(?!(?:Learned|Worked|Assisted|Helped|Participated|Collaborated|Utilized)\b)(?:\p{Lu}\p{Ll}+ed|Led|Built|Grew|Cut|Ran|Won|Held|Sold|Taught|Wrote|Made|Kept|Drove|Took|Brought|Set|Oversaw|Beat|Gave|Rebuilt|Rewrote)\b/u

/** Lines with a verb in front and no gap in them, as plain text without a full stop. */
const linesOf = (e: Entry, max: number): string[] => e.bullets.map((b) => unmark(b).trim().replace(/[.;]$/, '')).filter((t) => t && t.length <= max && !gapsIn(t).length && !WEAK.test(t) && opensWithVerb(t))
/** What a line is worth as proof: money and percentages first, then any number, then more than a few words. */
export const proof = (t: string): number => (/[$£€]\s?\d|\d\s?%/.test(t) ? 3 : hasNumber(t) ? 1.5 : 0) + (t.length > 45 ? 1 : 0)
const best = (lines: { t: string; w: number }[]): string[] => lines.sort((a, b) => b.w - a.w).map((l) => l.t)

/** The first part of "Charge Nurse, Cardiac ICU" or "Editor | Freelance". */
export const plainTitle = (t: string): string => unmark(t).replace(/^\s*\(([^)]*)\)\s*/, '$1 ').split(/\s*[,|(–—]|\s+-\s/)[0].trim()

const isTitleWord = (w: string): boolean => TITLE_WORDS.has(w) || RARER_TITLE_WORDS.has(w)
/** A job title inside a sentence: "a registered nurse", "an ICU nurse", "a Java developer". A word that isn't known keeps its capital, for it may be a name. */
export const spokenTitle = (t: string): string =>
  t
    .replace(/\bSr\b\.?/g, 'senior')
    .replace(/\bJr\b\.?/g, 'junior')
    .replace(/\bHead Start\b|\p{L}+/gu, (w) => (isTitleWord(w.toLowerCase()) && !(/^\p{Lu}{2,}$/u.test(w) && /\p{Ll}/u.test(t)) ? w.toLowerCase() : w))

interface Person {
  /** "Executive Chef with 12 years of experience, now at The Alder Room" */
  short: string
  /** "I am an executive chef with 12 years of experience, now at The Alder Room" */
  said: string
  working: boolean
}

/** When a school ends, in months, and whether that is still to come. */
function schoolEnd(e: Entry, now: Date): { end: number | null; still: boolean } {
  const end = moment(endsOf(e.date)?.[1] ?? e.date, now)
  return { end, still: /expected|anticipated/i.test(e.date) || (end !== null && (end >= now.getFullYear() * 12 + now.getMonth() || goesOn(e.date))) }
}

const IN_WORDS = 'two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ')
/** Not "a two-year program" or "90-year-old patients". */
const YEARS_TOLD = new RegExp(`(?<!\\b(?:last|past|first|next|every|each|within|these|those)\\s)\\b(over |more than )?(\\d{1,2}|${IN_WORDS.join('|')})(\\+)?[\\s-]*(?:years|yrs)\\b(?!\\s*(?:old|ago|later|in a row))`, 'gi')
/** " with 13 years of experience", counted from the dates. What the summary says goes before that, or a letter would
 *  speak of 13 years beside a resume that speaks of 11. Where the two are far apart, it is left out. */
function forYears(sections: Section[], counted: number): string {
  const told = sections.flatMap((s) => (s.kind === 'text' ? [...unmark(s.body).matchAll(YEARS_TOLD)] : [])).map(([, over, n, plus]) => ({ more: !!(over || plus), n: Number(n) || IN_WORDS.indexOf(n.toLowerCase()) + 2 }))
  const same = told.find(({ n }) => Math.abs(n - counted) <= 2)
  if (told.length && !same) return ''
  const [n, more] = same ? [same.n, same.more] : [Math.min(counted, 15), counted > 15]
  return n > 1 ? ` with ${more ? 'more than ' : ''}${n} years of experience` : ''
}

export function personIn(sections: Section[], now: Date): Person | null {
  const jobs = jobsIn(sections, 'work')
  const [job] = jobs
  if (job) {
    const where = calmWords(unmark(job.subtitle).trim().replace(/\.$/, ''))
    const title = calmWords(plainTitle(job.title))
    const spoken = spokenTitle(title)
    const rest = `${forYears(sections, yearsLike(jobs, now))}${where ? `, ${goesOn(job.date) ? 'now' : 'most recently'} at ${where}` : ''}`
    return { short: title + rest, said: `I am ${takesAn(spoken) ? 'an' : 'a'} ${spoken}${rest}`, working: true }
  }
  const [school] = jobsIn(sections, 'education')
  if (!school) return null
  const degree = calmWords(unmark(school.title).trim())
  const place = calmWords(unmark(school.subtitle).trim())
  const { end, still } = schoolEnd(school, now)
  const who = still ? 'Student' : end !== null && now.getFullYear() * 12 + now.getMonth() - end < 30 ? 'Recent graduate' : 'Graduate'
  const short = `${who}${place ? ` ${still ? 'at' : 'of'} ${place}` : ''} (${degree})`
  return { short, said: `I am a ${short[0].toLowerCase()}${short.slice(1)}`, working: false }
}

/** A first summary made of what the resume already says: the job, for how long, the skills and the best result. */
export function draftSummary(raw: ResumeData, now = new Date()): string | null {
  const data = clean(raw)
  const sections = visible(data.sections)
  const person = personIn(sections, now)
  if (!person) return null
  const listed = topSkills(sections)
  // Without a list the jobs speak for themselves, though one word in one line is not a skill yet.
  const named = listed.length ? listed : skillsLeftOut(data).slice(0, 3)
  const skills = listed.length || named.length > 1 ? and(named.map(inside)) : ''
  if (!person.working) return `${person.short}${skills ? `, skilled in ${skills}` : ''}. Looking for a first role in [area].`
  // The latest job before older ones.
  const [result] = best(jobsIn(sections, 'work').slice(0, 3).flatMap((e, n) => linesOf(e, 120).filter((t) => DID.test(t) && hasNumber(t)).map((t) => ({ t, w: proof(t) - n * 2 }))))
  return [`${person.short}.`, skills && `Skilled in ${skills}.`, result && `${result}.`].filter(Boolean).join(' ')
}

/** The lines of a resume that speak best for this job. Each next one shows something the ones before it don't. */
function bestFor(sections: Section[], post: string, most: number): { t: string; names: string[] }[] {
  const lines = sections
    .flatMap((s) => (s.kind === 'entries' && kindOf(s.title) !== 'education' ? s.items : []))
    .slice(0, 6)
    .flatMap((e, n) => linesOf(e, 170).map((t) => ({ t, w: proof(t) - n })))
  const fits = post ? shownBy(post, lines.map((l) => l.t)) : []
  const left = lines.map((l, i) => ({ ...l, names: fits[i]?.names ?? [], each: fits[i]?.each ?? [] }))
  const out: typeof left = []
  const worth = (l: (typeof left)[number]): number => l.w + 1.5 * l.names.reduce((sum, name, i) => sum + l.each[i] * (out.some((o) => o.names.includes(name)) ? 0.2 : 1), 0)
  while (left.length && out.length < most) {
    const next = left.reduce((a, b) => (worth(b) > worth(a) ? b : a))
    left.splice(left.indexOf(next), 1)
    out.push(next)
  }
  return out
}

/** Papers whose short name is not what one has: "the RN license", "a CPR certificate". */
const PAPERS: Record<string, string> = {
  RN: 'RN license',
  LPN: 'LPN license',
  CNA: 'CNA certificate',
  'nurse practitioner': 'nurse practitioner license',
  'physician assistant': 'physician assistant license',
  EMT: 'EMT license',
  CPR: 'CPR certificate',
  'first aid': 'first aid certificate',
  CPA: 'CPA license',
  'Series 7': 'Series 7 license',
  notary: 'notary commission',
  'enrolled agent': 'enrolled agent license',
  'registered architect': 'architect license',
  ITIL: 'ITIL certificate'
}
/** "I have the RN license, BSN and ACLS you ask for." There is nothing to add to that. */
const papersSaid = (names: string[]): string => (names.length ? `I have the ${and(names.slice(0, 4).map((n) => (Object.hasOwn(PAPERS, n) ? PAPERS[n] : inside(n))))} you ask for.` : '')

/** Not held yet, or no longer: "CPA candidate", "CFA Level I", "PMP (in progress)". */
const NOT_HELD = /\b(?:expected|anticipated|in progress|pending|candidate|pursuing|studying|eligible|working towards?|planned|exams?|expired|lapsed|inactive|level (?:[12]|I{1,2}))\b/i
/** The same in more words: "NCLEX-RN in March", "Enrolled in a CNA program", "Passed 2 of 4 CPA sections", "CDL permit". */
const NOT_YET =
  /\b(?:scheduled|awaiting|upcoming|to be taken|taking (?:the|my)\b(?! lead)|appl(?:ied|ying) for|licen[sc]e application|preparing for|enroll?ed|(?:currently|now) in (?:\w+ ){0,3}(?:training|school)|in training(?=\W*$| until| to be| as)|in process(?=\W*$| \()|in (?:the )?process of|permit|learner[’']?s licen[sc]e|provisional driving|\d of \d|(?<!passed (?:the )?)nclex(?!.*\bpassed))\b/i
/** In a list of papers a course isn't one: "CDL school", "CPA track". "CPR training" is, for that is how people write the certificate. */
const COURSE = /\b(?:school|program(?:me)?|track|sections?|parts?|(?<!\b(?:aid|cpr|aed|bls|acls|pals)[\s/]*)(?:training|course|class(?! \w{1,2}\b)))\b/i
const DAY = '((?:\\d\\d? )?(?:[a-z]{3,9}\\.?,? )?(?:\\d\\d?,? )?(?:19|20)\\d\\d|\\d\\d?/(?:\\d\\d?/)?\\d\\d(?:\\d\\d)?)\\b'
const UNTIL = new RegExp(`\\b(?:(?:valid|good)? ?(?:until|till|through|thru)|valid to|exp(?:ires?|iry|iration)?\\.?(?: date)?:?(?: on)?) ${DAY}|\\b(?:19|20)\\d\\d ?(?:[–—-]|to) ?${DAY}`, 'i')
/** "BLS, valid until 05/2024", "BLS (2019 – 2021)". A year by itself lasts until its December. */
function ranOut(paper: string, now: Date): boolean {
  const [, day, end = day] = UNTIL.exec(paper) ?? []
  const last = end ? moment(/^\d{4}$/.test(end) ? `December ${end}` : end, now) : null
  return last !== null && last < now.getFullYear() * 12 + now.getMonth()
}
/** The papers of a row, each with its dates and what it still waits for: "BLS, exp. 05/2027, CPA, in progress" are two. */
const NEXT_PAPER = /[,;|](?![^(]*\)|\s*(?:valid|exp|until|in progress|(?:\w+ )?pending|scheduled|(?:[a-z]{3,9}\.? )?(?:\d\d?,? )?(?:19|20)\d\d))/i
/** In a bullet others have licenses too: "Supervised 12 registered nurses", "Prepared files for the CPA". */
const HOLDS = /^(?!(?:supervis|train|led\b|lead|manag|coach|taught|teach|precept|hir|recruit|assist|support|overs|onboard|schedul|mentor)).*\b(?:hold|held|earned|obtained|passed|renew(?:ed)?|maintain(?:ed)?|became|gained|received|certified|licensed|credentialed)\b/i
/** People who work with or on what the title names: an "RN Recruiter" is no nurse. */
const ABOUT_OTHERS = /recruit|schedul|staffing|\bprogram\b|tutor|\bsales\b|billing|assistant to\b/i
const PEOPLE = /\b(?:[Rr]egistered|[Pp]ractical|[Vv]ocational) [Nn]urses\b|\b[Nn]urs(?:e|ing) (?:[Aa]ssistants|[Aa]ides|[Pp]ractitioners)\b|\b[Pp]hysician [Aa]ssistants\b|\b(?:[Ll]icensed|[Cc]ertified) (?!in\b|as\b)(?:\w+ )?\w*[a-rt-z]s\b/g
/** What a resume says someone has, a fact at a time. */
const holdings = (data: ResumeData, now: Date): string[] => {
  const told = (facts: string[]): string[] => facts.filter((t) => !NOT_YET.test(t) && !ranOut(t, now))
  const listed = (facts: string[]): string[] => told(facts).filter((t) => !COURSE.test(t))
  return [
    ...told([data.basics.headline]),
    ...visible(data.sections).flatMap((s): string[] =>
      s.kind === 'text'
        ? told(s.body.split(/[\n|;]|\.\s/))
        : s.kind === 'skills'
          ? listed(s.items.flatMap((r) => (r.value.trim() ? r.value : r.label).split(NEXT_PAPER)))
          : s.kind === 'list'
            ? listed(s.items.flatMap((l) => l.text.split(/[|;]/)))
            : s.items.flatMap((e) => {
                const kind = kindOf(s.title)
                const own = (kind === 'education' && schoolEnd(e, now).still) || (kind === 'work' && ABOUT_OTHERS.test(e.title)) ? '' : [e.title, e.subtitle, e.date].join(', ')
                if (kind === 'work' || kind === 'volunteer' || kind === 'projects') return [own, ...told(e.bullets.filter((b) => HOLDS.test(b.trim())))]
                return [...(kind ? [own] : listed([own])), ...listed(e.bullets)]
              })
    )
  ]
    .map((t) => t.replace(PEOPLE, ''))
    .filter((t) => t.trim() && !NOT_HELD.test(t))
}

/** The line under your name on LinkedIn, of at most 220 signs: the job, what you work with, your best result. */
export function draftHeadline(raw: ResumeData, now = new Date()): string {
  const data = clean(raw)
  const sections = visible(data.sections)
  const [job] = jobsIn(sections, 'work')
  const title = job ? calmWords(plainTitle(job.title)) : ''
  const where = job && goesOn(job.date) ? calmWords(unmark(job.subtitle).trim().replace(/\.$/, '')) : ''
  const who = title && where ? `${title} at ${where}` : unmark(data.basics.headline).trim() || title || (personIn(sections, now)?.short ?? '')
  // Beside the job of today stands what was achieved in it, and older results only when it has none. "Lead a team of 5" is a duty.
  const here = sections.flatMap((s): Section[] => (job && s.kind === 'entries' && s.items.includes(job) ? [{ ...s, items: [job] }] : []))
  const short = [here, sections].flatMap((from) => bestFor(from, '', 8).map((r) => r.t).filter((t) => t.length <= 90 && hasNumber(t) && DID.test(t)))
  const done = short[0]
  let out = who
  for (const more of [topSkills(sections).join(', '), done ?? '']) if (more && out.length + more.length + 3 <= 220) out = out ? `${out} | ${more}` : more
  return out
}

/** The "About" of a profile, in your own voice. At most 1,000 signs, which is what Naukri takes; LinkedIn has room for more. */
export function draftAbout(raw: ResumeData, now = new Date()): string {
  const sections = visible(clean(raw).sections)
  const summary = sections.find((s) => s.kind === 'text' && /summary|profile|about|objective/i.test(s.title))
  const person = personIn(sections, now)
  const first = (summary?.kind === 'text' && !gapsIn(summary.body).length && unmark(summary.body).trim()) || (person ? `${person.said}.` : '')
  const skills = topSkills(sections, 10)
  const text = (done: string[]): string =>
    [first, done.length ? `Some of what I have done:\n${done.map((t) => `• ${t}`).join('\n')}` : '', skills.length > 1 ? `What I work with: ${skills.join(', ')}` : ''].filter(Boolean).join('\n\n')
  // What the summary already says needs no second telling.
  const done = bestFor(sections, '', 3).map((r) => r.t).filter((t) => !first.includes(t))
  while (done.length && text(done).length > 1000) done.pop()
  return text(done)
}

/** What the post asks for and the resume has: the papers someone holds, and the skills. */
function askedOf(raw: ResumeData, post: string, now: Date): { papers: string[]; skills: string[] } {
  const got = matchJob(post, aiText(raw)).keywords.filter((k) => (k.found || k.said) && k.kind !== 'term')
  const names = (paper: boolean): string[] => got.filter((k) => (k.kind === 'credential') === paper).map((k) => k.name)
  const held = names(true).length ? new Set(shownBy(post, holdings(clean(raw), now)).flatMap((l) => l.names)) : null
  return { papers: names(true).filter((n) => held?.has(n)), skills: names(false) }
}

/** A short email to apply with, the resume attached. All of it comes from the resume, so nothing is left to fill in but
 *  what the post asks for and the resume doesn't say (`details`). */
export function draftMail(raw: ResumeData, job: Pick<JobInfo, 'company' | 'role' | 'post'>, now = new Date(), details = ''): string {
  const sections = visible(clean(raw).sections)
  const person = personIn(sections, now)
  const post = job.post.trim()
  const results = bestFor(sections, post, 2)
  const papers = papersSaid(post ? askedOf(raw, post, now).papers : [])
  const [role, company] = [job.role.trim(), job.company.trim()]
  return [
    oneStop(`I would like to apply for ${role ? `the ${role} position` : 'the position you posted'}${company ? ` at ${company}` : ''}. My resume is attached.${person ? ` ${person.said}.` : ''}`),
    ...(results.length ? [`${post ? 'What I bring to this job' : 'What I bring'}:\n${results.map((r) => `- ${r.t}`).join('\n')}`] : []),
    ...(papers ? [papers] : []),
    ...(details ? [details] : []),
    'I would be glad to tell you more. Thank you for your time.'
  ].join('\n\n')
}

/** The same for a chat, in two sentences. */
export function draftChat(raw: ResumeData, job: Pick<JobInfo, 'company' | 'role'>, now = new Date()): string {
  const person = personIn(visible(clean(raw).sections), now)
  const [role, company] = [job.role.trim(), job.company.trim()]
  return oneStop(`I would like to apply for ${role ? `the ${role} position` : 'the position you posted'}${company ? ` at ${company}` : ''}.${person ? ` ${person.said}.` : ''} My resume is attached.`)
}

/** Who they are, for somebody who may put in a word for them. */
export const draftMe = (raw: ResumeData, now = new Date()): string => ((p) => (p ? oneStop(`${p.said}.`) : ''))(personIn(visible(clean(raw).sections), now))

/** What the post wants to read in the letter and only the person knows, in sentences with their [gaps]. */
function wantedIn(post: string): string {
  const asks = howToApply(post).filter(forLetter).map((d) => d.says).join('\n')
  const time = asks.match(/\b(?:a|one) (?:time|situation|moment) (?:when |where |in which )?you\b[^.;:,?\n]{4,90}/i)?.[0].replace(/^one/i, 'a')
  return [
    time && `[About ${time}: what happened, what you did and how it ended, in two or three sentences.]`,
    /\b(?:salary|pay|compensation|wages?)\b/i.test(asks) && 'My salary expectation is [amount].',
    /\bnotice period\b/i.test(asks) && 'My notice period is [weeks].',
    /\bstart(?:ing)? date\b|\bwhen you (?:can|could|are able to) start\b|\bavailab\w+ to start\b/i.test(asks) ? 'I could start on [date].' : /\bavailab(?:le|ility)\b/i.test(asks) && 'I am available [days and times].'
  ]
    .filter(Boolean)
    .join(' ')
}

/** A letter with everything in it that the resume and the job post can say. What only the person knows is a [gap]. */
export function draftLetter(raw: ResumeData, job: Pick<JobInfo, 'company' | 'role' | 'post'>, now = new Date()): string {
  const sections = visible(clean(raw).sections)
  const person = personIn(sections, now)
  if (!person) return letterOutline(job)
  const company = job.company.trim() || '[Company]'
  const post = job.post.trim()
  const picked = bestFor(sections, post, 3)
  const results = picked.map((b) => b.t)
  while (results.length < 2) results.push(results.length ? '[A second result, or a skill the job asks for and where you used it.]' : '[A result that fits this job, with a number.]')
  const { papers, skills } = post ? askedOf(raw, post, now) : { papers: [], skills: [] }
  const more = skills.filter((n) => !picked.some((b) => b.names.includes(n))).slice(0, 3)
  const wanted = wantedIn(post)
  const has = [papersSaid(papers), more.length > 1 ? `You ${papers.length ? 'also ask' : 'ask'} for ${and(more.map(inside))}. [One sentence: where you used ${more.length > 2 ? 'them' : 'both'}.]` : ''].filter(Boolean).join(' ')
  return [
    oneStop(`I am applying for the ${job.role.trim() || '[Role]'} position at ${company}. ${person.said}. [One sentence: why this job, in your own words.]`),
    `${post ? 'What I bring to this job' : 'What I bring'}:\n${results.map((r) => `- ${r}`).join('\n')}`,
    ...(has ? [has] : []),
    ...(wanted ? [wanted] : []),
    oneStop(`I would be glad to talk through how I can help ${company}. Thank you for your time.`)
  ].join('\n\n')
}
