import { hasStreet } from './address'
import { mixedDates, mixedStops, withDates, withStops, writeMonth, type MonthStyle } from './alike'
import { gapsIn } from './gaps'
import { isReferees, isSecret, ON_REQUEST, privateLines, REQUEST_ONLY } from './personal'
import { bulletPlace, place } from './places'
import type { LineFix } from './slips'
import type { ResumeData, ResumeDoc, Section } from './types'

export type CheckLevel = 'warning' | 'info'

export interface Check {
  id: string
  level: CheckLevel
  title: string
  detail?: string
  /** `fix` puts it right; the others only answer it. */
  actions?: { label: string; fix?: boolean; run(): void }[]
  /** Ways to put it right in one go, and what to say then. */
  fixes?: { label: string; done: string; apply(data: ResumeData): ResumeData }[]
  /** The fields it is about (see places.ts), in reading order. */
  at?: string[]
  /** Lines to put right one by one, or to leave as they are. */
  lines?: CheckLine[]
}

export interface CheckLine extends LineFix {
  /** The word it is about, when there is no telling what it should be. */
  word?: string
  fix?(): void
  /** Says what leaving it does. */
  keepLabel?: string
  keep(): void
}

export interface PdfLayout {
  pages: number
  lastPageLines: number
  lastPageFill: number
  text?: string
}

const LONG_BULLET = 240

export const SMALL_OVERFLOW_LINES = 12

/** Below this share of the page filled, suggest adding content (Checks and Score agree). */
export const UNDERFILL = 0.6

/** How full page 2 may be for the tightest setting to pull it onto page 1, from roomy to tightest: the most that worked in any template. */
const ROOM = { large: [0.9, 0.52, 0.46, 0.36, 0.25], other: [0.7, 0.4, 0.34, 0.24, 0] }
export const canFit = (layout: PdfLayout, page: ResumeDoc['page']): boolean => layout.pages === 2 && layout.lastPageFill < ROOM[page?.size === 'large' ? 'large' : 'other'][(page?.fit ?? 0) + 1]

/** A cover letter: page fill and resume layout advice do not apply. */
const isLetter = (text = ''): boolean => /^\s*Dear\b/m.test(text) && /\b(Sincerely|Kind regards|Best regards|Regards|Yours (truly|faithfully))\b/.test(text)

/** Bracketed gaps a letter or template leaves for the writer to fill. */
const PLACEHOLDER = /\[(?:Role|Company|Your Name|Two or three sentences[^\]]*|[A-Z][a-z]+(?: [a-z]+){0,3} here)\]/g
/** What is still to be filled in. */
const openIn = (text: string): string[] => [...gapsIn(text).map((g) => g.text), ...(text.match(PLACEHOLDER) ?? [])]

export function layoutChecks(layout: PdfLayout | null): Check[] {
  if (!layout) return []
  const out: Check[] = []
  const gaps = [...new Set(openIn(layout.text ?? ''))]
  if (gaps.length)
    out.push({
      id: 'placeholder',
      level: 'warning',
      title: gaps.length === 1 ? 'A placeholder is still in the text' : `${gaps.length} placeholders are still in the text`,
      detail: `Replace ${gaps.slice(0, 2).map((g) => (g.length > 40 ? `${g.slice(0, 38)}…]` : g)).join(' and ')} before you send it.`
    })
  if (isLetter(layout.text)) {
    if (layout.pages > 1) out.push({ id: 'overflow', level: 'warning', title: 'The letter runs onto a second page', detail: 'Cover letters are read in one glance; keep it to one page.' })
    return out
  }
  if (layout.pages > 1) {
    const over = layout.pages - 1
    const lines = layout.lastPageLines
    const spill = over === 1 && lines > 0 && lines <= SMALL_OVERFLOW_LINES
    out.push({
      id: 'overflow',
      // A few stray lines are a mistake; a full second page is a choice.
      level: spill ? 'warning' : 'info',
      title: over === 1 ? 'Runs onto a second page' : `Runs onto ${layout.pages} pages`,
      detail:
        spill
          ? `Only about ${lines} line${lines === 1 ? '' : 's'} spill over. Trim a bullet or two, or pick a more compact template or font.`
          : over === 1
            ? 'Fine for a long career. For a one-page resume, cut older entries or try the Compact template.'
            : 'Two pages are enough for most jobs, and few people read further. Start with jobs from more than ten years ago: a line or two each will do. An academic CV can be longer.'
    })
  } else if (layout.lastPageFill > 0 && layout.lastPageFill < UNDERFILL) {
    out.push({
      id: 'underfill',
      level: 'info',
      title: `Page is about ${Math.round(layout.lastPageFill * 100)}% full`,
      detail: 'There is room for another project, award or a few more results.'
    })
  }
  return out
}

const SAMPLE_EMAIL = /@example\.(com|org|net)$/i

/** "I hereby declare that the information given above is true", as many resumes in India end. */
const OATH = /^\W*i,? (?:do )?(?:hereby |solemnly )*(?:declare|affirm|certify) that\b/i

interface Line {
  text: string
  at: string
  under: string
  of: Section
  without(d: ResumeData): ResumeData
}
/** Every line of the resume with its place in the form. */
function lines(data: ResumeData): Line[] {
  const change = (id: string, edit: (s: Section) => Section | null) => (d: ResumeData): ResumeData => ({ ...d, sections: d.sections.flatMap((s) => (s.id === id ? (edit(s) ?? []) : s)) })
  return data.sections.flatMap((s): Line[] => {
    if (s.kind === 'text')
      return s.body.split('\n').filter((l) => l.trim()).map((text, _i, all) => ({ text, at: place(s.id, 'body'), under: s.title, of: s, without: change(s.id, (x) => (all.length > 1 && x.kind === 'text' ? { ...x, body: x.body.split('\n').filter((l) => l !== text).join('\n').trim() } : null)) }))
    if (s.kind === 'list')
      return s.items.map((l, i) => ({ text: l.text, at: bulletPlace(s.id, i), under: s.title, of: s, without: change(s.id, (x) => (x.kind === 'list' && x.items.filter((y) => y.text.trim()).length > 1 ? { ...x, items: x.items.filter((y) => y.id !== l.id) } : null)) }))
    if (s.kind === 'skills')
      return s.items.map((r) => ({ text: [r.label, r.value].filter((x) => x.trim()).join(': '), at: place(r.id, 'label'), under: s.title, of: s, without: change(s.id, (x) => (x.kind === 'skills' && x.items.length > 1 ? { ...x, items: x.items.filter((y) => y.id !== r.id) } : null)) }))
    return s.items.flatMap((e) => e.bullets.map((text, i) => ({ text, at: bulletPlace(e.id, i), under: s.title, of: s, without: change(s.id, (x) => (x.kind === 'entries' ? { ...x, items: x.items.map((y) => (y.id === e.id ? { ...y, bullets: y.bullets.filter((_b, n) => n !== i) } : y)) } : x)) })))
  })
}

/** A section that lost its last line goes with it. */
const withoutEmpty = (was: ResumeData, now: ResumeData): ResumeData => ({
  ...now,
  sections: now.sections.filter((s) => s.kind !== 'text' || s.body.trim() || !was.sections.some((o) => o.id === s.id && o.kind === 'text' && o.body.trim()))
})

export function contentChecks(doc: ResumeDoc | null): Check[] {
  if (!doc) return []
  const out: Check[] = []
  const b = doc.data.basics
  if (!b.name.trim()) out.push({ id: 'name', level: 'warning', title: 'Your name is empty', detail: 'Add it under Personal details.', at: ['basics.name'] })
  if (!b.email.trim() && !b.phone.trim())
    out.push({ id: 'contact', level: 'warning', title: 'No email or phone number', detail: 'Recruiters need a way to reach you.', at: ['basics.email'] })
  if (hasStreet(b.location))
    out.push({ id: 'street', level: 'info', title: 'Your street address isn’t needed', detail: 'A city and state are enough for most applications, and safer to share.', at: ['basics.location'] })
  const sampleUrl = (u: string): boolean => /^(https?:\/\/)?(www\.)?example\.(com|org|net)\b/i.test(u.trim())
  const open = lines(doc.data).flatMap((l) => openIn(l.text).map((gap) => ({ gap, at: l.at })))
  if (open.length)
    out.push({
      id: 'gaps',
      level: 'warning',
      title: open.length === 1 ? '1 gap to fill in' : `${open.length} gaps to fill in`,
      detail: `${open[0].gap} is still in the text. Put your own facts there, or take the line out.`,
      at: [...new Set(open.map((g) => g.at))]
    })
  const samples = [
    ...(SAMPLE_EMAIL.test(b.email.trim()) ? ['basics.email'] : []),
    ...b.links.filter((l) => sampleUrl(l.url)).map((l) => place(l.id, 'url')),
    ...doc.data.sections.flatMap((s) => (s.kind === 'entries' ? s.items.filter((e) => sampleUrl(e.url)).map((e) => place(e.id, 'url')) : []))
  ]
  if (samples.length)
    out.push({
      id: 'sample',
      level: 'warning',
      title: 'Sample details are still in place',
      detail: 'Replace the example.com email and links (including project links) with your own.',
      at: samples
    })
  // Emoji print through the bundled Noto Emoji, in black and white. Symbols such as
  // ✓ ★ → are ordinary text and are not flagged.
  const emoji = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/u
  const withEmoji: string[] = []
  const emojiAt: string[] = []
  if ([b.name, b.headline, b.email, b.phone, b.location, ...b.links.map((l) => l.url)].some((t) => emoji.test(t ?? '')))
    (withEmoji.push('Personal details'), emojiAt.push('basics.name'))
  for (const s of doc.data.sections) if (emoji.test(JSON.stringify(s))) (withEmoji.push(s.title || 'Untitled section'), emojiAt.push(place(s.id, 'title')))
  if (withEmoji.length)
    out.push({
      id: 'emoji',
      level: 'info',
      title: 'Emoji print in black and white',
      detail: `In ${withEmoji.slice(0, 3).join(', ')}. Many applicant tracking systems drop them, so don’t let one carry meaning on its own.`,
      at: emojiAt
    })
  const all = lines(doc.data)
  // From the end, so that taking one bullet out doesn't move the others.
  const takeOut = (some: typeof all): Check['fixes'] => [
    { label: some.length > 1 ? 'Take them out' : 'Take it out', done: some.length > 1 ? `Took ${some.length} lines out.` : 'Took the line out.', apply: (d) => withoutEmpty(d, some.reduceRight((x, l) => l.without(x), d)) }
  ]
  const secret = all.filter((l) => isSecret(l.text))
  const personal = doc.data.sections.flatMap((s) => {
    const own = all.filter((l) => l.of === s)
    const said = privateLines(own.map((l) => l.text), s.title, s.kind === 'entries')
    return own.filter((l, i) => said.has(i) && !secret.includes(l))
  })
  if (secret.length)
    out.push({
      id: 'personal',
      level: 'warning',
      title: 'Take the ID number out',
      detail: 'A passport, tax, insurance or other ID number never belongs on a resume: whoever gets the file could use it.',
      at: secret.map((l) => l.at),
      fixes: takeOut(secret)
    })
  else if (personal.length)
    out.push({
      id: 'personal',
      level: 'info',
      title: 'Leave out personal details',
      detail: 'Age, gender, marital status, your parents’ names or a home address say nothing about the work, and employers in the US, UK, Canada and Australia would rather not see them. Keep them only where an employer asks.',
      at: personal.map((l) => l.at),
      fixes: takeOut(personal)
    })
  const oath = all.find((l) => OATH.test(l.text))
  if (oath)
    out.push({
      id: 'declaration',
      level: 'info',
      title: 'The declaration can go',
      detail: 'Only some applications for government jobs ask for one. The space is better spent on something you did.',
      at: [oath.at],
      fixes: [{ label: 'Take it out', done: 'Took the declaration out.', apply: (d) => (/^declaration$/i.test(oath.under.trim()) ? { ...d, sections: d.sections.filter((s) => !/^declaration$/i.test(s.title.trim())) } : oath.without(d)) }]
    })
  const request = all.find((l) => ON_REQUEST.test(l.text) || (/^\W*references?\W*$/i.test(l.under) && REQUEST_ONLY.test(l.text)))
  if (request)
    out.push({
      id: 'references',
      level: 'info',
      title: '“References available on request” can go',
      detail: 'Employers take it for granted. The line is better spent on something you did.',
      at: [request.at],
      fixes: [{ label: 'Take it out', done: 'Took the line out.', apply: request.without }]
    })
  const referees = doc.data.sections.filter((s) => !s.hidden && isReferees(s))
  if (referees.length)
    out.push({
      id: 'referees',
      level: 'info',
      title: 'References can wait until you’re asked',
      detail: 'Employers call them late, if at all, and the people you name may not want their number passed around. Hidden, the section stays in your file: Export makes a page of it when somebody asks, and after an interview the email “References” takes them from there.',
      at: [place(referees[0].id, 'title')],
      fixes: [{ label: 'Hide the section', done: 'The references are hidden. You can show them again with the eye beside the heading.', apply: (d) => ({ ...d, sections: d.sections.map((s) => (referees.some((r) => r.id === s.id) ? { ...s, hidden: true } : s)) }) }]
    })
  const dates = mixedDates(doc.data)
  if (dates) {
    const ways: MonthStyle[] = dates.styles.length ? [...new Set<MonthStyle>([...dates.styles, 'short'])] : []
    const [usual, other] = dates.examples
    out.push({
      id: 'dates',
      level: 'info',
      title: 'Dates are written in different ways',
      detail: ways.length
        ? `“${usual}” and “${other}”. Written alike, they are quicker to read, for people and for applicant tracking systems.`
        : `The dash is not the same everywhere: “${usual}”, but “${other}”.`,
      at: doc.data.sections.flatMap((s) => (s.kind === 'entries' ? s.items.filter((e) => e.date.includes(other)).slice(0, 1).map((e) => place(e.id, 'date')) : [])).slice(0, 1),
      fixes: ways.length ? ways.map((w) => ({ label: `Like “${writeMonth(3, '2021', w)}”`, done: 'All dates are written alike now.', apply: (d) => withDates(d, w) })) : [{ label: 'Make them alike', done: 'All dates are written alike now.', apply: (d) => withDates(d, null) }]
    })
  }
  const stops = mixedStops(doc.data)
  if (stops) {
    const { on, odd, rest } = stops
    out.push({
      id: 'stops',
      level: 'info',
      title: on ? `${odd} bullet${odd === 1 ? ' has' : 's have'} no period at the end, the other ${rest} do` : `${odd} bullet${odd === 1 ? ' ends' : 's end'} with a period, the other ${rest} don’t`,
      detail: 'Either is fine, as long as they all do the same.',
      at: stops.at.map((x) => bulletPlace(x.entry, x.index)),
      fixes: [{ label: on ? (odd === 1 ? 'Add it' : 'Add them') : odd === 1 ? 'Take it out' : 'Take them out', done: on ? 'Every bullet ends with a period now.' : 'No bullet ends with a period now.', apply: (d) => withStops(d, on) }]
    })
  }
  const long: string[] = []
  const longAt: string[] = []
  for (const s of doc.data.sections) {
    if (s.kind !== 'entries') continue
    for (const e of s.items) for (const [i, bl] of e.bullets.entries()) if (bl.length > LONG_BULLET) (long.push(e.title || s.title), longAt.push(bulletPlace(e.id, i)))
  }
  if (long.length)
    out.push({
      id: 'long-bullets',
      level: 'info',
      title: `${long.length} long bullet point${long.length === 1 ? '' : 's'}`,
      detail: `In ${[...new Set(long)].slice(0, 3).join(', ')}. Bullets over two lines are often skipped; aim for one strong result each.`,
      at: longAt
    })
  return out
}
