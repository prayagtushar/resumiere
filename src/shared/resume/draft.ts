import { aiText, jobsIn, kindOf, unmark } from './exports'
import { gapsIn } from './gaps'
import { jobLike } from './ideas'
import { matchJob, shownBy, SKILLS, skillsLeftOut } from './jd'
import { letterOutline } from './letter'
import { takesAn } from './letterReuse'
import { hasNumber, opensWithVerb, WEAK } from './score'
import { clean, visible } from './templates/common'
import type { Entry, JobInfo, ResumeData, Section } from './types'

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
export const NOW = /\b(?:present|now|current(?:ly)?|today|ongoing|to date)\b/i

/** One end of a date range in months, or null when it can't be told. */
function moment(text: string, now: Date): number | null {
  if (NOW.test(text)) return now.getFullYear() * 12 + now.getMonth()
  const short = text.match(/['’/](\d\d)$/)?.[1]
  const year = text.match(/(?:19|20)\d\d/)?.[0] ?? (short && (Number(short) < 50 ? '20' : '19') + short)
  if (!year) return null
  const name = MONTHS.indexOf(text.match(/\p{L}{3}/u)?.[0].toLowerCase() ?? '')
  const digits = Number(text.match(/\b(0?[1-9]|1[0-2])\/(?:\d\d)?\d\d$/)?.[1] ?? 1) - 1
  return Number(year) * 12 + (name < 0 ? digits : name)
}

/** "Mar 2019 – Present" in months from start to end. */
export function span(date: string, now: Date): [number, number] | null {
  const [from, to, ...more] = date.trim().split(/\s*[–—]\s*|\s+(?:-|to|until|till)\s+|(?<=\d)-(?=\d{4}|present|now|current)/i)
  if (!to || more.length) return null
  const end = moment(to, now)
  // "June – August 2019" says the year once.
  const start = moment(/\d/.test(from) ? from : `${from} ${to.match(/(?:19|20)\d\d/)?.[0] ?? ''}`, now)
  return start !== null && end !== null && end >= start ? [start, end] : null
}

/** Years spent in jobs like the first one. Two at once count once. */
export function yearsLike(jobs: Entry[], now = new Date()): number {
  const same = jobLike(jobs[0]?.title ?? '')?.name
  const spans = jobs.filter((e, i) => !i || (same && jobLike(e.title)?.name === same)).flatMap((e) => [span(e.date, now) ?? []]).filter((s) => s.length) as [number, number][]
  let months = 0
  let until = 0
  for (const [a, b] of spans.sort((x, y) => x[0] - y[0])) {
    months += Math.max(0, b - Math.max(a, until))
    until = Math.max(until, b)
  }
  return Math.floor(months / 12)
}

const SPOKEN = /\b(?:english|spanish|french|german|italian|portuguese|mandarin|cantonese|chinese|arabic|hindi|urdu|japanese|korean|russian|polish|dutch|vietnamese|tagalog|sign language|native|fluent|conversational|bilingual)\b/i
/** Lists that are made like skills but aren't: "Interests: distance running", "Licenses: RN". */
const NOT_SKILLS = /interest|hobb|activit|award|hono[u]?r|licen[cs]e|certif|membership|personal|coursework/i
const LEVEL = /^(?:(?:highly |very )?(?:advanced|intermediate|proficient|basic|expert|experienced|skilled|strong)(?: (?:in|with|at|knowledge of|user of))? )+/i
const EVERYDAY = new Set(SKILLS.map((s) => s.name).filter((n) => !/\p{Lu}/u.test(n)))
/** A skill as it is written inside a sentence: "Patient assessment" and "Scheduling" only had a capital because they came first. */
export const inside = (skill: string): string =>
  EVERYDAY.has(skill.toLowerCase()) || /^\p{Lu}\p{Ll}+(?:ing|tion|sion|ment|ance|ence)$|^\p{Lu}\p{Ll}+(?: (?:and |or )?\p{Ll}+)+$/u.test(skill) ? skill[0].toLowerCase() + skill.slice(1) : skill

/** Three skills, one from each group while there are groups to take from. */
function topSkills(sections: Section[]): string[] {
  const rows = sections
    .flatMap((s) => (s.kind === 'skills' && !NOT_SKILLS.test(s.title) ? s.items.filter((r) => !NOT_SKILLS.test(r.label)) : []))
    .map((r) => unmark(r.value.trim() ? r.value : r.label).split(/[,;•·|]\s*(?![^(]*\))/).map((x) => x.replace(/\s*\([^)]*\)/g, '').replace(LEVEL, '').trim()).filter((x) => x && x.length < 32 && !SPOKEN.test(x)))
  const out: string[] = []
  for (let n = 0; n < 3; n++) for (const r of rows) if (r[n] && !out.includes(r[n])) out.push(r[n])
  return out.slice(0, 3)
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
const plainTitle = (t: string): string => unmark(t).split(/\s*[,|(–—]|\s+-\s/)[0].trim()

const TITLE_WORDS = new Set(
  `abuse account accountant accounting accounts acquisition actor adjunct adjuster admin administrative administrator admissions advanced adviser advisor after agent aide aircraft ambassador analyst analytics apprentice
architect architectural archivist area art artist assembler assembly assistant associate assurance attendant attorney audit auditor auto automation automotive babysitter back baker bank banker banking banquet bar barber
barista bartender basketball beautician beauty behavior behavioral behaviour behavioural benefits beverage bike biller billing biology bookkeeper brand broker builder building bus business busser buyer cabin cafe call
camp captain cardiac care caregiver carer caretaker carpenter carrier case cashier catering center centre certified chain chair charge chef chemist chemistry chess chief childcare circulation civil claims classroom
cleaner cleaning clerk client clinical cloud club co coach coaching coding commercial communications community compliance computer concierge conference construction consultant consulting content contract contractor
control controller cook coordinator copywriter corporate correctional cosmetologist counsellor counselor courier creative creator credit crew curator curriculum custodian customer cyber cybersecurity data database day
daycare delivery demand dental dentist department deputy design designer desk desktop detective developer development diesel digital dining director dishwasher dispatcher distribution doctor dog drafter drive driver
early ecommerce economics economist editor editorial education educator electrical electrician elementary email embedded emergency employed employee employment end energy engineer engineering enrollment enterprise
entrepreneur entry environmental equipment estate esthetician evening event events executive experience fabricator facilities facility factory farm fast field film finance financial firefighter fitness fleet flight floor
florist food foreman forklift founder founding freelance front frontend fulfillment full fundraiser fundraising gardener gas general generalist geography graduate grant graphic grocery groomer grounds groundskeeper group
growth guard guest guidance guide hair hairdresser handler handyman head health healthcare help high history holder home hospital hospitality host hostess hotel house housekeeper housekeeping human hygienist illustrator
industrial infantryman information infrastructure innovation inside inspector installer instruction instructional instructor insurance integration intelligence interaction interior intern internal international
interpreter inventory investment investor janitor jeweler job journalist journeyman junior key kindergarten kitchen lab labor laboratory laborer labourer landscape landscaper language law lawyer lead leader learning
leasing lecturer legal librarian library licensed lieutenant life lifeguard line literacy loan locksmith logistics loss machine machinist mail maintenance makeup management manager managing manufacturing market marketer
marketing mason massage master material materials math mathematics mechanic mechanical media medical member membership mental mentor merchandise merchandiser merchandising metal middle midwife military mobile model
morning mortgage motion museum music musician nail nanny network night nonprofit nurse nursery nursing nutritionist occupational of office officer online operations operative operator optician optometrist order organizer
orientation orthodontic outdoor outreach outside overnight owner package packer painter paralegal paramedic paraprofessional parking parts pastry pathologist patient payable payroll pediatric peer penetration people
performance personal petty pharmacist pharmacy phlebotomist photographer physical physician physics physiotherapist picker pilot pipefitter planner planning plant platform platoon plumber police policy pool port porter
postal postdoctoral practical practice practitioner prep preparer preschool president press prevention principal print private process procurement producer product production professor program programme programmer
project projects property psychologist public publicist purchasing quality radiographer radiologic real realtor receivable receiving reception receptionist records recreation recruiter recruiting recruitment regional
registered relations relationship reliability repair reporter reporting representative research researcher reservations resident residential resource resources respiratory restaurant retail revenue risk roofer room route
runner safety sales sanitation school science scientist scribe seasonal secondary secretary security self senior sergeant server service services shared sheet shelter sheriff shift shipping shop site social software
solutions sous special specialist speech sports squad stack staff statistician stock stocker store strategic strategist strategy structural student stylist substance substitute success summer superintendent supervisor
supplemental supply support surgeon surgical sustainability swim system systems tailor talent tax teacher teaching team tech technical technician technologist telemarketer teller test tester testing theater theatre
therapist therapy thru ticket tour toy trade traffic trainee trainer training transit translator transport transportation travel treasurer treasury truck tutor undergraduate underwriter unit user utility valet vehicle
veterinarian veterinary vice video videographer virtual visual volunteer waiter waitress walker warehouse waste water web wedding welder welding wellness wholesale window wireless women worker workforce workshop writer
writing yard years yoga youth zoo`.split(/\s+/)
)
/** A job title inside a sentence: "a registered nurse", "an ICU nurse", "a Java developer". A word that isn't known keeps its capital, for it may be a name. */
export const spokenTitle = (t: string): string => t.replace(/\bHead Start\b|\p{L}+/gu, (w) => (TITLE_WORDS.has(w.toLowerCase()) ? w.toLowerCase() : w))

interface Person {
  /** "Executive Chef with 12 years of experience, now at The Alder Room" */
  short: string
  /** "I am an executive chef with 12 years of experience, now at The Alder Room" */
  said: string
  working: boolean
}

export function personIn(sections: Section[], now: Date): Person | null {
  const jobs = jobsIn(sections, 'work')
  const [job] = jobs
  if (job) {
    const years = yearsLike(jobs, now)
    const where = unmark(job.subtitle).trim().replace(/\.$/, '')
    const title = plainTitle(job.title)
    const spoken = spokenTitle(title)
    const rest = `${years > 1 ? ` with ${years > 15 ? 'more than 15' : years} years of experience` : ''}${where ? `, ${NOW.test(job.date) ? 'now' : 'most recently'} at ${where}` : ''}`
    return { short: title + rest, said: `I am ${takesAn(spoken) ? 'an' : 'a'} ${spoken}${rest}`, working: true }
  }
  const [school] = jobsIn(sections, 'education')
  if (!school) return null
  const degree = unmark(school.title).trim()
  const place = unmark(school.subtitle).trim()
  const end = moment(school.date.split(/\s*[–—]\s*|\s+(?:-|to)\s+/).at(-1) ?? '', now)
  const today = now.getFullYear() * 12 + now.getMonth()
  const still = /expected|anticipated/i.test(school.date) || (end !== null && (end >= today || NOW.test(school.date)))
  const who = still ? 'Student' : end !== null && today - end < 30 ? 'Recent graduate' : 'Graduate'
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

/** A letter with everything in it that the resume and the job post can say. What only the person knows is a [gap]. */
export function draftLetter(raw: ResumeData, job: Pick<JobInfo, 'company' | 'role' | 'post'>, now = new Date()): string {
  const sections = visible(clean(raw).sections)
  const person = personIn(sections, now)
  if (!person) return letterOutline(job)
  const company = job.company.trim() || '[Company]'
  const post = job.post.trim()
  const lines = sections
    .flatMap((s) => (s.kind === 'entries' && kindOf(s.title) !== 'education' ? s.items : []))
    .slice(0, 6)
    .flatMap((e, n) => linesOf(e, 170).map((t) => ({ t, w: proof(t) - n })))
  const fits = post ? shownBy(post, lines.map((l) => l.t)) : []
  const results = best(lines.map((l, i) => ({ ...l, w: l.w + 1.5 * (fits[i]?.worth ?? 0) }))).slice(0, 3)
  while (results.length < 2) results.push(results.length ? '[A second result, or a skill the job asks for and where you used it.]' : '[A result that fits this job, with a number.]')
  const asked = post ? matchJob(post, aiText(raw)).keywords.filter((k) => k.found && k.kind !== 'term').slice(0, 3).map((k) => inside(k.name)) : []
  return [
    `I am applying for the ${job.role.trim() || '[Role]'} position at ${company}. ${person.said}. [One sentence: why this job, in your own words.]`,
    `${post ? 'What I have done that fits this job' : 'Some of what I have done'}:\n${results.map((r) => `- ${r}`).join('\n')}`,
    ...(asked.length > 1 ? [`You ask for ${and(asked)}. [One sentence: where you used ${asked.length > 2 ? 'them' : 'both'}.]`] : []),
    `I would be glad to talk through how I can help ${company}. Thank you for your time.`
  ].join('\n\n')
}
