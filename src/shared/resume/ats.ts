import type { Check } from './checks'
import { jobsIn } from './exports'
import { kindOf } from './headings'
import { place } from './places'
import type { ResumeData } from './types'

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/
const PHONE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3,4}[\s.-]?\d{3,4}/
const ODD_DASH = /[\u2010\u2011\u2012\u2212]/

/** Parsers go by the word: "Marketing Experience" and "Skills & Interests" file as well as the plain ones. */
const HEADINGS: Record<string, RegExp> = {
  Experience: /\bexperience\b|^(?:employment|work|career)(?: history)?$|^(?:academic )?appointments$|^internships?$/i,
  Education: /\beducation\b/i,
  Skills: /\bskills\b|^technologies$|^tech(?:nical)? stack$|\bcompetenc(?:ies|e)$|^(?:areas of )?expertise$/i
}
/** A few words, each with a capital: not a sentence that ends in "experience". */
const titled = (l: string): boolean => l.length <= 48 && !/[.,:;]/.test(l) && l.split(/[\s/]+/).every((w) => /^(?:\p{Lu}|(?:&|and|of|the|in)$)/u.test(w))

// Private-use (icon fonts), replacement and control characters.
// Icon fonts also come through as a lone letter just before an email, phone or
// link (“Ɵ lina@…”). A lone letter before an ordinary word (“à Paris”) is fine.
const JUNK = /[\uE000-\uF8FF\uFFFD\u0000-\u0008]|(?<=^|\s)[\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF\u0180-\u024F\u0370-\u04FF](?=\s+(?:[+(\d]|\S+@|\S+\.\w{2,}\/))/gm

export interface AtsReport {
  checks: Check[]
  headings: string[]
  email: string | null
  phone: string | null
}

const clean = (s: string): string => s.replace(/\s+/g, ' ').trim()

export function analyzeAtsText(text: string): AtsReport {
  const lines = text.split('\n').map(clean).filter(Boolean)
  const checks: Check[] = []
  const words = text.split(/\s+/).filter((w) => /[A-Za-z]{2,}/.test(w)).length

  if (words < 30) {
    checks.push({
      id: 'ats-no-text',
      level: 'info',
      title: 'Too little text to check yet',
      detail: `The PDF has ${words} word${words === 1 ? '' : 's'}. The ATS checks run once there are at least 30.`
    })
    return { checks, headings: [], email: null, phone: null }
  }

  const email = text.match(EMAIL)?.[0] ?? null
  const phoneLine = lines.slice(0, 12).find((l) => /\d{3}/.test(l) && /\d[\d\s().\u2010-\u2012\u2212+-]{7,}\d/.test(l))
  const phone = text.match(PHONE)?.[0] ?? null

  // An address wrapped in a narrow column reaches a parser in two pieces.
  const wrapped = email ? null : text.replace(/(?<=[@._-])[ \t]*\n[ \t]*|[ \t]*\n[ \t]*(?=[@._-])/g, '').match(EMAIL)?.[0]
  if (wrapped)
    checks.push({
      id: 'ats-email',
      level: 'warning',
      title: 'Your email is split across two lines',
      detail: `“${wrapped}” is too long for its column, so a parser reads it as two pieces. Use a shorter address or a template with a full-width header.`
    })
  else if (!email)
    checks.push({ id: 'ats-email', level: 'warning', title: 'An ATS can’t find your email', detail: 'Write it as plain text (name@domain.com), not only as a link or icon.' })
  if (!phone && phoneLine && ODD_DASH.test(phoneLine))
    checks.push({
      id: 'ats-phone',
      level: 'warning',
      title: 'Your phone number may not be recognized',
      detail: 'This font turns "-" into a special hyphen in the PDF text, which some systems don’t accept. Use spaces between digit groups (+1 555 019 6630) or an ATS-safe font.'
    })

  const headings: string[] = []
  // A margin label (“EXPERIENCE  Senior Engineer …”) shares a line with the first entry.
  const labels = (l: string): string[] => {
    const caps = l.split(' ').slice(0, 4)
    const n = caps.findIndex((w) => !/^[A-Z&/]{2,}$|^&$/.test(w))
    return caps.slice(0, n < 0 ? caps.length : n).map((_, i, a) => a.slice(0, i + 1).join(' '))
  }
  for (const l of lines)
    for (const [name, re] of Object.entries(HEADINGS))
      if (!headings.includes(name) && [l, ...labels(l)].some((x) => titled(x) && re.test(x))) headings.push(name)
  // Academic CVs list publications and research in place of a skills block.
  const academic = lines.some((l) => /^(selected )?publications$/i.test(l) || /^(SELECTED )?PUBLICATIONS\b/.test(l))
  const missing = Object.keys(HEADINGS).filter((h) => !headings.includes(h) && !(academic && h === 'Skills'))
  if (missing.length)
    checks.push({
      id: 'ats-headings',
      level: 'info',
      title: `No “${missing.join('” or “')}” heading`,
      detail: 'These systems sort your content by heading. If you have it under another name, such as “Where I’ve worked”, use the plain word.'
    })

  const junk = [...new Set(text.match(JUNK) ?? [])]
  if (junk.length)
    checks.push({
      id: 'ats-junk',
      level: 'warning',
      title: `${junk.length} unreadable character${junk.length === 1 ? '' : 's'} in the extracted text`,
      detail: `Icons or symbol fonts come through as “${junk.slice(0, 5).join(' ')}”. Remove them or use a template without icons.`
    })

  if (/[\uFB00-\uFB06]/.test(text))
    checks.push({
      id: 'ats-ligatures',
      level: 'info',
      title: 'Ligatures in the text layer',
      detail: 'Letter pairs like “fi” are stored as a single “ﬁ” character, so a search for “profile” may miss “proﬁle” in your PDF.'
    })

  return { checks, headings, email, phone }
}

/** A field a job site fills in from the PDF, or fails to. */
export interface Filled {
  label: string
  ok: boolean
  /** `miss`: what it leaves empty there. `at`: the field to fill in (see places.ts), where the resume doesn't have it either. */
  lines: { main: string; sub?: string; date?: string; miss?: string; at?: string }[]
}

/** What a job site fills in, from a resume read back out of its own PDF. `own`: the resume it was made from, where there is a form. */
export function filledIn(read: ResumeData, own: ResumeData | null): Filled[] {
  const b = read.basics
  const one = (label: string, value: string, field?: 'name' | 'email' | 'phone'): Filled => ({
    label,
    ok: !!value.trim(),
    lines: [{ main: value.trim() || 'Not found', at: field && own && !value.trim() && !own.basics[field].trim() ? place('basics', field) : undefined }]
  })
  const out = [one('Name', b.name, 'name'), one('Email', b.email, 'email'), one('Phone', b.phone, 'phone')]
  if (b.location.trim() || own?.basics.location.trim()) out.push(one('Location', b.location))
  for (const [label, kind, what] of [
    ['Jobs', 'work', 'job'],
    ['Education', 'education', 'school']
  ] as const) {
    const got = read.sections.flatMap((s) => (s.kind === 'entries' && kindOf(s.title) === kind ? s.items : [])).filter((e) => e.title.trim() || e.subtitle.trim())
    const mine = own ? jobsIn(own.sections, kind) : []
    const had = own ? mine.length : 1
    if (!got.length && !had) continue
    const lines = got.map((e, i): Filled['lines'][number] => {
      const [main, sub] = e.title.trim() ? [e.title.trim(), e.subtitle.trim()] : [e.subtitle.trim(), '']
      // Many leave out when they graduated, and may.
      // Where no employer is given, a department in the title is easily taken for one.
      const given = had === got.length ? mine[i] : undefined
      const miss = kind === 'work' ? [!e.title.trim() && 'job title', !(given ?? e).subtitle.trim() && 'employer', !e.date.trim() && 'dates'].filter(Boolean).join(' or ') : ''
      const empty = given && miss ? (['subtitle', 'date'] as const).find((k) => !given[k].trim()) : undefined
      return { main, sub: sub || undefined, date: e.date.trim() || undefined, miss: miss ? `No ${miss} found` : undefined, at: given && empty ? place(given.id, empty) : undefined }
    })
    const less = had - got.length
    if (own && less > 0) lines.push({ main: got.length ? `${less} more ${what}${less > 1 ? 's' : ''} on your resume not found` : 'Not found' })
    out.push({ label, ok: !!got.length && !(own && less > 0) && !lines.some((l) => l.miss), lines: lines.length ? lines : [{ main: 'Not found' }] })
  }
  const skillsIn = (d: ResumeData): string[] =>
    d.sections.flatMap((s) => (s.hidden || !HEADINGS.Skills.test(s.title.trim()) ? [] : s.kind === 'skills' ? s.items.map((r) => r.value) : s.kind === 'list' ? s.items.map((l) => l.text) : s.kind === 'text' ? [s.body] : s.items.map((e) => e.title))).filter((t) => t.trim())
  // An academic CV lists publications in their place.
  if (skillsIn(own ?? read).length || (!own && !read.sections.some((s) => /publications/i.test(s.title)))) out.push(one('Skills', skillsIn(read).join(', ')))
  return out
}
