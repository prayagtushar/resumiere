import { clean, visible } from './templates/common'
import { redactContacts } from './redact'
import { prettyUrl } from './tex'
import { newId, type ResumeData, type Section } from './types'

/** What the form writes inside a text: **bold**, *italic*, [text](url) and bare links. The PDF reads the same (tex.ts, inline). */
export const MARKS = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s<>()]*[^\s<>().,;:!?'"])/g

/** **bold**, *italic* and [text](url) as plain words. */
export const unmark = (t: string): string =>
  t
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label: string, url: string) => (label === url || prettyUrl(url) === label ? label : `${label} (${prettyUrl(url)})`))
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')

/** Where a link goes, or null when it isn't one to follow. The form asks for "linkedin.com/in/you":
 *  without https:// that names a file next to the document. */
export function href(url: string): string | null {
  const u = url.trim()
  const to = /^(https?:\/\/|mailto:|tel:)/i.test(u) ? u : /^[^\s@/:]+@[^\s@/]+\.[^\s@/]+$/.test(u) ? `mailto:${u}` : /^[a-z][a-z\d+.-]*:/i.test(u) || !/^[^\s/]+\.[^\s]+$/.test(u) ? '' : `https://${u}`
  try {
    // A space or a stray % is encoded: some readers refuse a whole file over one bad address.
    const safe = encodeURI(to).replace(/%25(?=[\da-f]{2})/gi, '%')
    return new URL(safe) && safe
  } catch {
    return null
  }
}

/** A longer text as paragraphs. A line break stays, unless it only wraps a pasted sentence: the PDF runs on there too. */
export const paragraphs = (t: string): string[] =>
  t
    .replace(/\r\n?|[\v\f\u0085\u2028\u2029]/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.trim().replace(/[ \t]*\n[ \t]*/g, '\n').replace(/(?<=[^\n]{50}[^.!?:;\n])\n|\n(?=\p{Ll})/gu, ' '))
    .filter(Boolean)

const line = (...parts: string[]): string => parts.map((p) => p.trim()).filter(Boolean).join(' | ')

/** For the text boxes of job portals: no layout to break, one thing per line. */
export function toPlainText(raw: ResumeData): string {
  const data = clean(raw)
  const b = data.basics
  const out = [[b.name.trim(), b.headline.trim(), line(b.email, b.phone, b.location), ...b.links.map((l) => prettyUrl(l.url))].filter(Boolean).join('\n')]
  for (const s of visible(data.sections)) {
    const body =
      s.kind === 'text'
        ? unmark(s.body.trim())
        : s.kind === 'entries'
          ? s.items.map((e) => [line(e.title, e.subtitle), line(e.date, e.location, e.url && prettyUrl(e.url)), ...e.bullets.map((x) => `- ${unmark(x)}`)].filter(Boolean).join('\n')).join('\n\n')
          : s.kind === 'skills'
            ? s.items.map((r) => [r.label.trim(), unmark(r.value.trim())].filter(Boolean).join(': ')).join('\n')
            : s.items.map((l) => `- ${unmark(l.text)}`).join('\n')
    out.push([s.title.trim().toUpperCase(), body].filter(Boolean).join('\n'))
  }
  return `${out.join('\n\n')}\n`
}

export function toMarkdown(raw: ResumeData): string {
  const data = clean(raw)
  const b = data.basics
  const link = (url: string, label = ''): string => `[${label.trim() || prettyUrl(url)}](${/^[a-z]+:/i.test(url) ? url : `https://${url}`})`
  const out = [`# ${b.name.trim() || 'Resume'}`]
  if (b.headline.trim()) out.push(`**${b.headline.trim()}**`)
  const contact = [b.email.trim() && `[${b.email.trim()}](mailto:${b.email.trim()})`, b.phone.trim(), b.location.trim(), ...b.links.map((l) => link(l.url, l.label))].filter(Boolean)
  if (contact.length) out.push(contact.join(' · '))
  for (const s of visible(data.sections)) {
    if (s.title.trim()) out.push(`## ${s.title.trim()}`)
    if (s.kind === 'text') out.push(s.body.trim())
    else if (s.kind === 'entries')
      for (const e of s.items) {
        const head = [e.title.trim(), e.subtitle.trim()].filter(Boolean).join(', ')
        if (head) out.push(`### ${head}`)
        const meta = [e.date.trim(), e.location.trim(), e.url.trim() && link(e.url, e.urlLabel)].filter(Boolean).join(' · ')
        if (meta) out.push(meta)
        if (e.bullets.length) out.push(e.bullets.map((x) => `- ${x.trim()}`).join('\n'))
      }
    else if (s.kind === 'skills') out.push(s.items.map((r) => `- ${r.label.trim() ? `**${r.label.trim()}:** ` : ''}${r.value.trim()}`).join('\n'))
    else out.push(s.items.map((l) => `- ${l.text.trim()}`).join('\n'))
  }
  return `${out.join('\n\n')}\n`
}

/** What the AI reads: dates and structure included, email and phone left out. */
export const aiText = (data: ResumeData): string =>
  redactContacts(toMarkdown({ ...data, basics: { ...data.basics, email: '', phone: '' } }), [data.basics.email, data.basics.phone]).text
/** Goes with aiText, so nothing is marked down for what was held back. */
export const aiNote = (now = new Date()): string =>
  `Today is ${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}. The email address and phone number were left out for privacy; do not mention them as missing.`

// JSON Resume (jsonresume.org): the common format other resume tools read and write.

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
/** "Jan 2022" or "2022" to the ISO dates JSON Resume wants; anything else is left out. */
function isoDate(t: string): string | undefined {
  const m = t.trim().match(/^(?:([A-Za-z]{3})[a-z]*\.?\s+)?(\d{4})$/)
  if (!m) return undefined
  const month = m[1] ? MONTHS.indexOf(m[1].toLowerCase()) + 1 : 0
  return month ? `${m[2]}-${String(month).padStart(2, '0')}` : m[2]
}
function isoRange(date: string): { startDate?: string; endDate?: string } {
  const [a, b] = date.split(/\s*(?:–|—|-|\bto\b)\s*/)
  const [start, end] = [isoDate(a ?? ''), isoDate(b ?? '')]
  if (b === undefined) return start ? { endDate: start } : {}
  return { ...(start ? { startDate: start } : {}), ...(end ? { endDate: end } : {}) }
}

type Kind = 'work' | 'education' | 'projects' | 'volunteer'
const kindOf = (title: string): Kind | null =>
  /educat|degree|school/i.test(title) ? 'education' : /project|portfolio|open.?source/i.test(title) ? 'projects' : /volunt|leadership|service/i.test(title) ? 'volunteer' : /experience|employ|work|career|intern|appoint|position/i.test(title) ? 'work' : null

export function toJsonResume(raw: ResumeData): Record<string, unknown> {
  const data = clean(raw)
  const b = data.basics
  const out: Record<string, unknown> = { $schema: 'https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json' }
  const full = (u: string): string => (/^[a-z]+:/i.test(u) ? u : `https://${u}`)
  const add = (key: string, items: unknown[]): void => {
    if (items.length) out[key] = [...((out[key] as unknown[] | undefined) ?? []), ...items]
  }
  const basics: Record<string, unknown> = {
    name: b.name,
    label: b.headline,
    email: b.email,
    phone: b.phone,
    ...(b.location ? { location: { address: b.location } } : {}),
    profiles: b.links.map((l) => ({ network: prettyUrl(l.url).split('/')[0].replace(/\.\w+$/, ''), url: full(l.url) }))
  }
  out.basics = basics
  for (const s of visible(data.sections)) {
    if (s.kind === 'text') basics.summary = [basics.summary, unmark(s.body)].filter(Boolean).join('\n\n')
    else if (s.kind === 'skills') add('skills', s.items.map((r) => ({ name: r.label || s.title, keywords: unmark(r.value).split(/,\s*(?![^(]*\))/).filter(Boolean) })))
    else if (s.kind === 'list') {
      const text = s.items.map((l) => unmark(l.text))
      if (/language/i.test(s.title)) add('languages', text.map((language) => ({ language })))
      else if (/certif|licen/i.test(s.title)) add('certificates', text.map((name) => ({ name })))
      else if (/publica|paper/i.test(s.title)) add('publications', text.map((name) => ({ name })))
      else if (/interest|hobb/i.test(s.title)) add('interests', text.map((name) => ({ name })))
      else add('awards', text.map((title) => ({ title })))
    } else {
      const kind = kindOf(s.title) ?? 'work'
      add(
        kind,
        s.items.map((e) => {
          const common = { ...isoRange(e.date), ...(e.url ? { url: full(e.url) } : {}) }
          const highlights = e.bullets.map(unmark)
          if (kind === 'education') return { institution: e.subtitle, area: e.title, ...common, courses: highlights }
          if (kind === 'projects') return { name: e.title, description: e.subtitle, ...common, highlights }
          return { [kind === 'work' ? 'name' : 'organization']: e.subtitle, position: e.title, ...(e.location ? { location: e.location } : {}), ...common, highlights }
        })
      )
    }
  }
  return out
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.map(obj) : [])
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter(Boolean) : [])
const niceDate = (d: string): string => {
  const m = d.match(/^(\d{4})(?:-(\d{2}))?/)
  if (!m) return d
  const month = m[2] ? MONTHS[Number(m[2]) - 1] : undefined
  return month ? `${month[0].toUpperCase()}${month.slice(1)} ${m[1]}` : m[1]
}

/** A JSON Resume file as a resume here, or null when it isn't one. */
export function fromJsonResume(text: string): ResumeData | null {
  let raw: Record<string, unknown>
  try {
    raw = obj(JSON.parse(text))
  } catch {
    return null
  }
  const b = obj(raw.basics)
  if (!Object.keys(b).length && !Array.isArray(raw.work)) return null
  const loc = obj(b.location)
  const sections: Section[] = []
  const summary = str(b.summary)
  if (summary) sections.push({ id: newId(), kind: 'text', title: 'Summary', body: summary })
  const entries = (title: string, items: Record<string, unknown>[], name: (x: Record<string, unknown>) => [string, string], ongoing: boolean): void => {
    if (!items.length) return
    sections.push({
      id: newId(),
      kind: 'entries',
      title,
      items: items.map((x) => {
        const [t, sub] = name(x)
        const [from, to] = [niceDate(str(x.startDate)), niceDate(str(x.endDate))]
        const about = str(x.summary) || (title === 'Projects' ? '' : str(x.description))
        const bullets = [...(about ? [about] : []), ...strings(x.highlights), ...strings(x.courses)]
        return { id: newId(), title: t, subtitle: sub, date: from ? `${from} – ${to || (ongoing ? 'Present' : '')}`.replace(/ – $/, '') : to, location: str(x.location), url: str(x.url), urlLabel: '', bullets }
      })
    })
  }
  entries('Experience', list(raw.work), (x) => [str(x.position), str(x.name) || str(x.company)], true)
  entries('Projects', list(raw.projects), (x) => [str(x.name), str(x.description) || strings(x.keywords).join(', ')], false)
  entries('Volunteering', list(raw.volunteer), (x) => [str(x.position), str(x.organization)], true)
  entries('Education', list(raw.education), (x) => [[str(x.studyType), str(x.area)].filter(Boolean).join(', '), str(x.institution)], false)
  const skills = list(raw.skills)
  if (skills.length) sections.push({ id: newId(), kind: 'skills', title: 'Skills', items: skills.map((s) => ({ id: newId(), label: str(s.name), value: strings(s.keywords).join(', ') || str(s.level) })) })
  const lines = (title: string, items: string[]): void => {
    if (items.some(Boolean)) sections.push({ id: newId(), kind: 'list', title, items: items.filter(Boolean).map((t) => ({ id: newId(), text: t })) })
  }
  const by = (...p: string[]): string => p.filter(Boolean).join(', ')
  const dated = (t: string, d: unknown): string => (t && str(d) ? `${t} (${str(d).slice(0, 4)})` : t)
  lines('Certifications', list(raw.certificates).map((c) => dated(by(str(c.name), str(c.issuer)), c.date)))
  lines('Awards', list(raw.awards).map((a) => dated(by(str(a.title), str(a.awarder)), a.date)))
  lines('Publications', list(raw.publications).map((p) => dated(by(str(p.name), str(p.publisher)), p.releaseDate)))
  lines('Languages', list(raw.languages).map((l) => (str(l.fluency) ? `${str(l.language)} (${str(l.fluency)})` : str(l.language))))
  lines('Interests', list(raw.interests).map((i) => by(str(i.name), ...strings(i.keywords))))
  const urls = [str(b.url) || str(b.website), ...list(b.profiles).map((x) => str(x.url))].filter(Boolean)
  return {
    basics: {
      name: str(b.name),
      headline: str(b.label),
      email: str(b.email),
      phone: str(b.phone),
      location: str(loc.address) || by(str(loc.city), str(loc.region), str(loc.countryCode)),
      links: [...new Set(urls)].map((url) => ({ id: newId(), label: '', url }))
    },
    sections
  }
}
