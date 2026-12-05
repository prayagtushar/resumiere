import type { Entry, ResumeData, Section } from './types'
import { newId } from './types'

type Kind = 'summary' | 'experience' | 'education' | 'projects' | 'skills' | 'list'

const HEADINGS: [RegExp, Kind, string][] = [
  [/^(professional |career )?(summary|profile|objective|about( me)?)$/i, 'summary', 'Summary'],
  [/^(work |professional |relevant )?(experience|employment( history)?|work history|career history|internships?)$/i, 'experience', 'Experience'],
  [/^education( (and|&) .*)?$|^academics?$/i, 'education', 'Education'],
  [/^(personal |selected |side |academic |key )?projects?$|^open[ -]source( contributions)?$/i, 'projects', 'Projects'],
  [/^(technical |core |key )?skills( (and|&) .*)?$|^technologies$|^tech(nical)? stack$|^tools$/i, 'skills', 'Skills'],
  [/^(certifications?|licenses?|awards?( (and|&) honou?rs)?|honou?rs|achievements|publications|talks|languages|interests|activities|volunteer(ing)?( experience)?|leadership|extracurriculars?|courses|coursework)$/i, 'list', '']
]

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/
const PHONE = /(?:\+?\d{1,3}[\s.\u2010-\u2012-]?)?\(?\d{2,4}\)?[\s.\u2010-\u2012-]?\d{3,4}[\s.\u2010-\u2012-]?\d{3,4}/
const URL = /\b(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|io|dev|org|net|me|app|co|ai|in|xyz|tech|site)(?:\/[^\s|,]*)?/gi
const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?'
const DATE = new RegExp(`(?:${MONTH}\\s*)?(?:19|20)\\d{2}\\s*(?:[-\\u2010-\\u2014–]|to)\\s*(?:(?:${MONTH}\\s*)?(?:19|20)\\d{2}|present|current|now|today)|(?:${MONTH}\\s+)(?:19|20)\\d{2}|\\b(?:19|20)\\d{2}\\b`, 'i')
const BULLET = /^[•·▪●◦○■□▶►▸➤✓✔\-*–]\s*/

const clean = (s: string): string =>
  s
    .replace(/[\u2010-\u2012]/g, '-')
    .replace(/(^|\s)[\u00C0-\u00FF\u0180-\u024F\u0370-\u04FF\uE000-\uF8FF](?=\s|$|[A-Z0-9+(])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()

function headingKind(line: string, allowGeneric = true): [Kind, string] | null {
  const l = line.replace(/[:|]+$/, '').trim()
  if (l.length > 40 || /[.@]/.test(l)) return null
  for (const [re, kind, title] of HEADINGS) if (re.test(l)) return [kind, title || titleCase(l)]
  if (allowGeneric && /^[A-Z][A-Z &/+-]{2,}$/.test(l) && l.split(/\s+/).length <= 5) return ['list', titleCase(l)]
  return null
}

function splitLocation(part: string): [string, string] {
  const prefixed = part.match(/^(.+)\s+((?:San|Santa|Los|Las|New|Salt|St\.|Saint|El|Fort|Palo|Mountain|Long|Grand|Kansas|Oklahoma|Jersey|Rio|Sao|São|Hong|Kuala|Tel|Buenos|Mexico|Abu|Cape) [A-Z][a-z.]+,\s*[A-Z]{2})$/)
  const m = prefixed ?? part.match(/^(.+)\s+([A-Z][a-z.]+,\s*[A-Z]{2}|Remote|Hybrid)$/)
  return m ? [m[1], m[2]] : [part, '']
}

const titleCase = (s: string): string => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())

function linkLabel(url: string): string {
  if (/github\.com/i.test(url)) return 'GitHub'
  if (/linkedin\.com/i.test(url)) return 'LinkedIn'
  if (/gitlab\.com/i.test(url)) return 'GitLab'
  return 'Portfolio'
}

function entryFrom(header: string[], body: string[]): Entry {
  const joined = header.join(' | ')
  const date = joined.match(DATE)?.[0] ?? ''
  const urls = joined.match(URL) ?? []
  const rest = joined.replace(date, '|').replace(URL, '|')
  const lines = rest.split(/\s*\|\s*/).map(clean).filter((p) => p && !/^[-|]+$/.test(p))
  let location = ''
  const parts: string[] = []
  for (const line of lines) {
    if (!location && /^((?:[A-Z][a-z.]+ )?[A-Z][a-z.]+,\s*[A-Z]{2}|Remote|Hybrid)$/.test(line)) {
      location = line
      continue
    }
    const [head, loc] = splitLocation(line)
    if (loc && !location) location = loc
    parts.push(...head.split(/\s*[•·–—]\s*|\s{2,}|\t/).map(clean).filter(Boolean))
  }
  const named = parts.filter((p) => p !== location && !/^(remote|hybrid)$/i.test(p))
  return {
    id: newId(),
    title: named[0] ?? '',
    subtitle: named.slice(1, 3).join(', '),
    date: clean(date),
    location,
    url: urls[0] ? (urls[0].startsWith('http') ? urls[0] : `https://${urls[0]}`) : '',
    urlLabel: urls[0] ? urls[0].replace(/^https?:\/\/(www\.)?/, '') : '',
    bullets: body.map((b) => clean(b.replace(BULLET, ''))).filter(Boolean)
  }
}

function entries(lines: string[]): Entry[] {
  const out: Entry[] = []
  let header: string[] = []
  let body: string[] = []
  const flush = (): void => {
    if (header.length || body.length) out.push(entryFrom(header, body))
    header = []
    body = []
  }
  for (const raw of lines) {
    const isBullet = BULLET.test(raw)
    if (isBullet) {
      body.push(raw)
      continue
    }
    if (body.length && (/^[a-z(]/.test(raw) || !/[.!?)]$/.test(body[body.length - 1].trim()))) {
      body[body.length - 1] += ` ${raw}`
      continue
    }
    if (!body.length && header.length && DATE.test(header.join(' ')) && DATE.test(raw)) flush()
    if (body.length || (header.length >= 2 && DATE.test(header.join(' ')) && !DATE.test(raw))) {
      if (!body.length && header.length >= 2 && !DATE.test(raw) && raw.length > 60) {
        body.push(raw)
        continue
      }
      flush()
    }
    header.push(raw)
  }
  flush()
  return out.filter((e) => e.title || e.bullets.length)
}

export function parseResumeText(input: string): ResumeData {
  const lines = input.split(/\r?\n/).map((l) => l.replace(/\f/g, '').trim()).filter(Boolean)
  const firstHeading = lines.findIndex((l, i) => i > 0 && headingKind(l, false))
  const top = lines.slice(0, firstHeading < 0 ? Math.min(lines.length, 6) : firstHeading)
  const topText = top.join(' | ')

  const urls = [...new Set((topText.match(URL) ?? []).filter((u) => !EMAIL.test(u) && !u.includes('@')))]
  const email = topText.match(EMAIL)?.[0] ?? ''
  const phone = clean(topText.replace(EMAIL, ' ').match(PHONE)?.[0] ?? '')
  let name = clean(top[0]?.replace(EMAIL, '').split(/\s*[|•·]\s*/)[0] ?? '')
  let headline = top[1] && !EMAIL.test(top[1]) && !PHONE.test(top[1]) && top[1].length < 80 ? clean(top[1]) : ''
  const words = name.split(' ')
  if (words.length > 4 && !headline) {
    headline = words.slice(2).join(' ')
    name = words.slice(0, 2).join(' ')
  }
  const location =
    topText
      .split(/\s*[|•·]\s*/)
      .map(clean)
      .find((p) => /^[A-Z][a-zA-Z .]+,\s*[A-Z][A-Za-z .]+$/.test(p) && !EMAIL.test(p)) ?? ''

  const sections: Section[] = []
  let current: { kind: Kind; title: string; lines: string[] } | null = null
  const push = (): void => {
    if (!current || !current.lines.length) return
    const { kind, title, lines: ls } = current
    if (kind === 'summary') sections.push({ id: newId(), kind: 'text', title, body: clean(ls.join(' ')) })
    else if (kind === 'skills')
      sections.push({
        id: newId(),
        kind: 'skills',
        title,
        items: ls.map((l) => {
          const [label, ...v] = l.replace(BULLET, '').split(':')
          return v.length ? { id: newId(), label: clean(label), value: clean(v.join(':')) } : { id: newId(), label: '', value: clean(label) }
        })
      })
    else if (kind === 'list') sections.push({ id: newId(), kind: 'list', title, items: ls.map((l) => ({ id: newId(), text: clean(l.replace(BULLET, '')) })) })
    else sections.push({ id: newId(), kind: 'entries', title, items: entries(ls) })
  }
  for (const l of lines.slice(top.length)) {
    const h = headingKind(l)
    if (h) {
      push()
      current = { kind: h[0], title: h[1], lines: [] }
    } else current?.lines.push(l)
  }
  push()

  return {
    basics: {
      name,
      headline,
      email,
      phone,
      location,
      links: urls.slice(0, 4).map((u) => ({ id: newId(), label: linkLabel(u), url: u.startsWith('http') ? u : `https://${u}` }))
    },
    sections
  }
}

const str = { type: 'string' } as const
const obj = (properties: Record<string, unknown>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })

export function aiParseSchema(): Record<string, unknown> {
  const entry = obj({ title: str, subtitle: str, date: str, location: str, url: str, bullets: { type: 'array', items: str } })
  return obj({
    basics: obj({ name: str, headline: str, email: str, phone: str, location: str, links: { type: 'array', items: obj({ label: str, url: str }) } }),
    sections: {
      type: 'array',
      items: obj({
        title: str,
        kind: { type: 'string', enum: ['text', 'entries', 'skills', 'list'] },
        body: str,
        entries: { type: 'array', items: entry },
        skills: { type: 'array', items: obj({ label: str, value: str }) },
        items: { type: 'array', items: str }
      })
    }
  })
}

export const AI_PARSE_SYSTEM =
  'You convert resume text into structured JSON. Copy wording exactly: never rewrite, summarize, improve or invent anything. Keep every bullet. Put dates as written. Use "entries" for jobs, education and projects (title = role/degree/project, subtitle = organisation or tech), "skills" for label: value rows, "list" for simple items, "text" for a summary paragraph. Fill unused fields with empty strings or empty arrays.'

interface AiParsed {
  basics: { name: string; headline: string; email: string; phone: string; location: string; links: { label: string; url: string }[] }
  sections: { title: string; kind: 'text' | 'entries' | 'skills' | 'list'; body: string; entries: Omit<Entry, 'id' | 'urlLabel'>[]; skills: { label: string; value: string }[]; items: string[] }[]
}

export function fromAiParse(p: AiParsed): ResumeData {
  return {
    basics: { ...p.basics, links: (p.basics.links ?? []).map((l) => ({ id: newId(), ...l })) },
    sections: (p.sections ?? []).map((s): Section => {
      if (s.kind === 'text') return { id: newId(), kind: 'text', title: s.title, body: s.body }
      if (s.kind === 'skills') return { id: newId(), kind: 'skills', title: s.title, items: s.skills.map((r) => ({ id: newId(), ...r })) }
      if (s.kind === 'list') return { id: newId(), kind: 'list', title: s.title, items: s.items.map((text) => ({ id: newId(), text })) }
      return { id: newId(), kind: 'entries', title: s.title, items: s.entries.map((e) => ({ id: newId(), ...e, urlLabel: e.url.replace(/^https?:\/\/(www\.)?/, '') })) }
    })
  }
}
