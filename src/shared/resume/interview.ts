import { and, NOW, personIn, proof, span } from './draft'
import { jobsIn, kindOf, unmark } from './exports'
import { gapsIn } from './gaps'
import { matchJob, resumeText, shownBy } from './jd'
import { interviewWhen } from './job'
import { shownResume } from './shown'
import type { JobInfo, ResumeDoc } from './types'

/** Something on the resume to talk about, and what the post asks for that it shows. */
export interface Story {
  asked: string[]
  line: string
  where: string
}
export interface Prep {
  stories: Story[]
  /** Asked for, and only named on the resume. */
  named: string[]
  /** Asked for, and nowhere on it. */
  missing: string[]
  questions: { ask: string; help: string }[]
  /** What to ask them. */
  yours: string[]
}

const MONTH = /\p{L}{3,}\.?\s+(?:(?:19|20)\d\d|['’]\d\d)|\b\d{1,2}\/(?:\d\d)?\d\d\b/gu
const monthName = (m: number): string => new Date(Math.floor(m / 12), m % 12, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

/** The time without a job they will ask about: since the last one, or six months and more between two. */
function pause(dates: string[], now: Date): string | null {
  // Dates in years alone can't tell a pause from the turn of a year.
  if (dates.some((d) => (d.match(MONTH) ?? []).length + (NOW.test(d) ? 1 : 0) < 2)) return null
  const spans = dates.flatMap((d) => [span(d, now) ?? []]).filter((s) => s.length) as [number, number][]
  if (!spans.length || spans.length < dates.length) return null
  spans.sort((a, b) => b[0] - a[0])
  const today = now.getFullYear() * 12 + now.getMonth()
  let start = today
  for (const [from, to] of spans) {
    if (start - to > (start === today ? 3 : 6) && today - to < 120) return start === today ? `What have you been doing since ${monthName(to)}?` : `What did you do between ${monthName(to)} and ${monthName(start)}?`
    start = Math.min(start, from)
  }
  return null
}

/** What to have ready for an interview, from the resume and the job post. */
export function prepare(raw: ResumeDoc, now = new Date()): Prep {
  const { data } = shownResume(raw)
  const post = raw.job?.post.trim() ?? ''
  const company = raw.job?.company.trim() ?? ''
  const lines = data.sections
    .flatMap((s) => (s.kind === 'entries' ? s.items.map((e) => ({ e, late: kindOf(s.title) === 'education' ? 3 : 0 })) : []))
    .flatMap(({ e, late }, n) =>
      e.bullets.map((b) => ({ line: unmark(b).trim().replace(/[.;]$/, ''), where: [e.title, e.subtitle].map((t) => unmark(t).trim()).filter(Boolean).join(', '), n: n + late }))
    )
    .filter((l) => l.line && !gapsIn(l.line).length)
  const shown = post ? shownBy(post, lines.map((l) => l.line)) : []
  const told = new Set<string>()
  const stories: Story[] = []
  const left = new Set(lines.keys())
  /** The next line worth telling: what it adds that no other has shown yet, then what it proves, then how recent it is. */
  const next = (fits: boolean): boolean => {
    let best = -1
    let most = -Infinity
    for (const i of left) {
      const fresh = (shown[i]?.names ?? []).filter((n) => !told.has(n)).length
      const worth = fresh * 2 + proof(lines[i].line) - lines[i].n * 0.5
      if ((!fits || fresh) && worth > most) [best, most] = [i, worth]
    }
    if (best < 0) return false
    left.delete(best)
    const asked = (shown[best]?.names ?? []).filter((n) => !told.has(n))
    asked.forEach((n) => told.add(n))
    stories.push({ asked: asked.slice(0, 4), line: lines[best].line, where: lines[best].where })
    return true
  }
  while (stories.length < 5 && post && next(true));
  while (stories.length < 3 && next(false));

  const asked = post ? matchJob(post, resumeText({ ...raw, data })).keywords.filter((k) => !told.has(k.name)) : []
  const jobs = jobsIn(data.sections, 'work')
  const [job] = jobs
  const person = personIn(data.sections, now)
  const where = job ? unmark(job.subtitle).trim() : ''
  const brief = /\b(?:intern(?:ship)?|temp(?:orary)?|seasonal|volunteer|contract(?:or)?|freelance|self-employed|owner|founder)\b/i
  const gone = pause(jobs.map((e) => e.date), now)
  return {
    stories,
    named: asked.filter((k) => k.found && k.kind !== 'term').slice(0, 5).map((k) => k.name),
    missing: asked.filter((k) => !k.found && !k.coveredBy && !k.said && k.kind !== 'term').slice(0, 4).map((k) => k.name),
    questions: [
      { ask: 'Tell me about yourself.', help: person ? `Start with “${person.said}.” Then your best result, and why this job.` : 'What you do, your best result, and why this job. One minute is enough.' },
      { ask: company ? `Why do you want to work at ${company}?` : 'Why do you want this job?', help: 'Name one thing about them that you looked up, and how it fits what you do.' },
      ...(job && where && !brief.test(`${job.title} ${job.date}`) ? [{ ask: NOW.test(job.date) ? `Why are you leaving ${where}?` : `Why did you leave ${where}?`, help: 'Say what you want next. Don’t complain about where you were.' }] : []),
      ...(gone ? [{ ask: gone, help: 'One honest sentence, then what you did next.' }] : []),
      { ask: 'What is your biggest weakness?', help: 'Something true that you are working on, and what you do about it.' },
      { ask: 'What pay are you looking for?', help: 'Look up the usual pay for this job near you first, and give a range.' }
    ],
    yours: ['What should the person in this job have done after three months?', 'What does a normal day look like?', 'Who would I work with most?', 'What do people find hardest about this job?', 'What happens next, and when will I hear from you?']
  }
}

/** All of it as text, to print or keep on a phone. */
export function prepText(p: Prep, job: JobInfo | undefined, a4 = false): string {
  const list = (items: string[]): string => items.map((i) => `- ${i}`).join('\n')
  const when = job ? interviewWhen(job, a4) : ''
  return [
    [[job?.role.trim(), job?.company.trim()].filter(Boolean).join(', '), when && `Interview ${when}`, job?.notes.trim()].filter(Boolean).join('\n'),
    p.stories.length && `WHAT TO TELL THEM\n${list(p.stories.map((s) => `${s.asked.length ? `${and(s.asked)}: ` : ''}${s.line}${s.where ? ` (${s.where})` : ''}`))}`,
    p.named.length && `ALSO ASKED FOR, AND ON YOUR RESUME\n${list(p.named)}`,
    p.missing.length && `ASKED FOR, AND NOT ON YOUR RESUME\n${list(p.missing)}`,
    `QUESTIONS TO EXPECT\n${list(p.questions.map((q) => `${q.ask} ${q.help}`))}`,
    `WHAT TO ASK THEM\n${list(p.yours)}`
  ]
    .filter(Boolean)
    .join('\n\n')
}
